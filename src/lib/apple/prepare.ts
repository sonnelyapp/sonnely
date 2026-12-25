/**
 * 곡 위에 마우스를 올리면 그 곡을 미리 준비해 둬요. 누르면 준비된 걸로 바로 틀어요.
 *
 * MusicKit은 곡을 틀기 전에 Apple에 재생 정보(webPlayback: 음악 파일 주소·라이선스 주소)를 물어봐요.
 * 다음 곡에는 MusicKit이 스스로 미리 해 두는데(prepareToPlayNextItem), 그 기능을 빌려 마우스를 올린 곡에도 해요.
 * 준비된 MediaItem 을 setQueue 에 그대로 넣으면 MusicKit이 다시 묻지 않아요 (items 는 MediaItem 도 받아요).
 * 2026-12-10 Windows 측정: 누르고 소리까지 2.3~2.7초 → 1.9~2.1초.
 *
 * 공개 API가 아니에요 (MusicKit.MediaItem, music._services.mediaItemPlayback.prepareToPlay).
 * Apple이 바꿔서 없어지면 아무것도 안 하고, 누르면 예전처럼 틀어요.
 */

import type { PlayableTrack } from "@/lib/types"
import { prepareAudioHead, type AudioHeadItem } from "./audio-head"
import { toQueueItem, type MusicKitInstance, type PreparedMediaItem } from "./musickit-client"

/** 준비한 곡을 이만큼만 믿어요. 음악 파일 주소가 오래되면 Apple이 거절할 수 있어요 */
const FRESH_MS = 10 * 60_000
/** 너무 많이 쌓지 않게 */
const MAX_PREPARED = 30

type MediaItem = PreparedMediaItem & AudioHeadItem

type Internals = {
  _services?: { mediaItemPlayback?: { prepareToPlay?: (item: MediaItem) => Promise<unknown> } }
}

type MediaItemConstructor = new (descriptor: ReturnType<typeof toQueueItem>) => MediaItem

const prepared = new Map<string, { item: MediaItem; at: number }>()
const pending = new Map<string, { item: MediaItem; taken: boolean }>()
const preparing = new WeakMap<MediaItem, Promise<unknown>>()

function canPrepare(music: MusicKitInstance) {
  return music.isAuthorized && !music.previewOnly && navigator.onLine !== false
}

/** Prepare the actual queue object so MusicKit can reuse its playback data. */
export async function prepareQueueItem(
  music: MusicKitInstance,
  item: MediaItem,
  valid: () => boolean = () => true
) {
  if (!canPrepare(music) || !valid()) return
  try {
    if (!item.isPreparedToPlay) {
      let promise = preparing.get(item)
      if (!promise) {
        const service = (music as unknown as Internals)._services?.mediaItemPlayback
        if (typeof service?.prepareToPlay !== "function") return
        promise = Promise.resolve(service.prepareToPlay(item))
        preparing.set(item, promise)
        void promise.finally(() => preparing.delete(item)).catch(() => {})
      }
      await promise
    }
    if (item.isPreparedToPlay === false || !canPrepare(music) || !valid()) return
    await prepareAudioHead(item, music.bitrate, () => canPrepare(music) && valid())
  } catch {
    // MusicKit will try again when the user actually plays this item.
  }
}

function internals(music: MusicKitInstance) {
  const MediaItemClass = (window.MusicKit as { MediaItem?: MediaItemConstructor } | undefined)?.MediaItem
  const prepareToPlay = (music as unknown as Internals)._services?.mediaItemPlayback?.prepareToPlay
  if (typeof MediaItemClass !== "function" || typeof prepareToPlay !== "function") return null
  return { MediaItemClass, prepareToPlay: prepareToPlay.bind((music as unknown as Internals)._services!.mediaItemPlayback) }
}

/** 곡을 미리 준비해요. 로그인 전(미리듣기)이거나 MusicKit이 바뀌어 못 하면 아무것도 안 해요 */
export function prepareTrack(music: MusicKitInstance, track: PlayableTrack) {
  if (!canPrepare(music)) return
  const id = track.playParams.id
  const known = prepared.get(id)
  if ((known && Date.now() - known.at < FRESH_MS) || pending.has(id)) return
  const parts = internals(music)
  if (!parts) return

  let item: MediaItem
  try {
    item = new parts.MediaItemClass(toQueueItem(track))
  } catch {
    return
  }
  const entry = { item, taken: false }
  pending.set(id, entry)
  Promise.resolve()
    .then(() => parts.prepareToPlay(item))
    .then(() => {
      if (item.isPreparedToPlay === false) return
      void prepareAudioHead(item, music.bitrate, () => canPrepare(music))
      if (entry.taken) return
      prepared.delete(id)
      prepared.set(id, { item, at: Date.now() })
      // 오래된 것부터 지워요 (Map 은 넣은 순서를 기억해요)
      while (prepared.size > MAX_PREPARED) prepared.delete(prepared.keys().next().value!)
    })
    .catch(() => {
      // 못 했으면 누를 때 MusicKit이 평소처럼 준비해요
    })
    .finally(() => pending.delete(id))
}

/** 미리 준비해 둔 곡이 있으면 꺼내 줘요 (한 번 쓰면 지워요: 같은 객체를 두 재생 목록에 넣지 않게) */
export function takePrepared(track: PlayableTrack): MediaItem | null {
  const id = track.playParams.id
  const known = prepared.get(id)
  prepared.delete(id)
  if (known && Date.now() - known.at < FRESH_MS) {
    const underway = pending.get(id)
    if (underway?.item === known.item) underway.taken = true
    return known.item
  }
  const underway = pending.get(id)
  // Metadata can be ready while MusicKit is still finishing preloadItem.
  if (underway && !underway.taken && underway.item.isPreparedToPlay === true) {
    underway.taken = true
    return underway.item
  }
  return null
}

/** Observe MusicKit directly; the UI's once-a-second position must not schedule this work. */
export function watchQueuePreparation(music: MusicKitInstance, isStation: () => boolean) {
  const browserEvents = window
  let generation = 0
  let lastTime = music.currentPlaybackTime
  let startedAt = Date.now()
  let played = 0
  let scheduled = false
  let current = music.nowPlayingItem
  const allowed = () => canPrepare(music) && !isStation() && music.isPlaying && !!music.nowPlayingItem &&
    music.repeatMode !== 1 &&
    music.nowPlayingItem?.type !== "radioStation"
  const reset = () => {
    generation++
    lastTime = music.currentPlaybackTime
    startedAt = Date.now()
    played = 0
    scheduled = false
    current = music.nowPlayingItem
  }
  const onTime = () => {
    const time = music.currentPlaybackTime
    const delta = time - lastTime
    if (!allowed() || music.nowPlayingItem !== current || delta < 0 || delta > 2.5) {
      reset()
      return
    }
    lastTime = time
    played += delta
    if (scheduled || played <= 5 || Date.now() - startedAt <= 5000) return
    scheduled = true
    const version = generation
    const items = music.queue.items
    const at = music.queue.position
    if (at < 0 || at >= items.length) return
    const neighbors = [at + 1, at + 2, at - 1].flatMap((index) => {
      const wrapped = music.repeatMode === 2 ? (index + items.length) % items.length : index
      const item = items[wrapped]
      return item && wrapped !== at && item.type !== "radioStation" ? [item] : []
    })
    void (async () => {
      for (const item of new Set(neighbors)) {
        const valid = () => generation === version && allowed() && music.nowPlayingItem === current &&
          music.queue.items.includes(item)
        if (!valid()) return
        await prepareQueueItem(music, item, valid)
      }
    })()
  }
  const events = [
    "nowPlayingItemDidChange", "queueItemsDidChange", "queuePositionDidChange", "playbackStateDidChange",
    "shuffleModeDidChange", "repeatModeDidChange", "authorizationStatusDidChange",
  ] as const
  for (const name of events) music.addEventListener(name, reset)
  music.addEventListener("playbackTimeDidChange", onTime)
  browserEvents.addEventListener("online", reset)
  browserEvents.addEventListener("offline", reset)
  return () => {
    generation++
    for (const name of events) music.removeEventListener(name, reset)
    music.removeEventListener("playbackTimeDidChange", onTime)
    browserEvents.removeEventListener("online", reset)
    browserEvents.removeEventListener("offline", reset)
  }
}
