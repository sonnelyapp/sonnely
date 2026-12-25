/**
 * Warm playback metadata without changing MusicKit's seamless playback timeline.
 * Only the actual next playable queue item may be sent to prepareToPlay.
 */

import type { PlayableTrack } from "@/lib/types"
import { prepareAudioHead, type AudioHeadItem } from "./audio-head"
import {
  refreshDeveloperToken,
  toQueueItem,
  type MusicKitInstance,
  type MusicKitMediaItem,
  type PreparedMediaItem,
} from "./musickit-client"

const FRESH_MS = 10 * 60_000
const MAX_PREPARED = 30

type MediaItem = PreparedMediaItem & AudioHeadItem
type QueueMediaItem = MusicKitMediaItem & MediaItem
type PlaybackService = {
  prepareToPlay?: (item: MediaItem) => Promise<unknown>
  prepareForEncryptedPlayback?: (item: MediaItem, options: { bitrate: number }) => Promise<unknown>
}
type Internals = { _services?: { mediaItemPlayback?: PlaybackService } }
type MediaItemConstructor = new (descriptor: ReturnType<typeof toQueueItem>) => MediaItem

function serviceFor(music: MusicKitInstance) {
  return (music as unknown as Internals)._services?.mediaItemPlayback
}

function canPrepare(music: MusicKitInstance) {
  return music.isAuthorized && !music.previewOnly && navigator.onLine !== false
}

function nextQueueItem(music: MusicKitInstance): QueueMediaItem | null {
  const queue = music.queue as MusicKitInstance["queue"] & { nextPlayableItem?: MusicKitMediaItem | null }
  if ("nextPlayableItem" in queue) return queue.nextPlayableItem ?? null
  const index = queue.position + 1
  return queue.items[index] ?? (music.repeatMode === 2 ? queue.items[0] : null) ?? null
}

export function createTrackPreparation(refreshToken = refreshDeveloperToken) {
  const prepared = new Map<string, { item: MediaItem; at: number }>()
  const pending = new Map<string, { item: MediaItem; taken: boolean }>()
  const preparing = new WeakMap<MediaItem, Promise<boolean>>()

  async function prepareMetadata(music: MusicKitInstance, item: MediaItem, valid: () => boolean): Promise<boolean> {
    if (!canPrepare(music) || !valid()) return false
    if (item.isPreparedToPlay) return true
    const underway = preparing.get(item)
    if (underway) return underway
    const service = serviceFor(music)
    if (typeof service?.prepareForEncryptedPlayback !== "function") return false
    const promise = (async () => {
      try {
        if (!await refreshToken(music) || !canPrepare(music) || !valid()) return false
        await service.prepareForEncryptedPlayback!(item, { bitrate: music.bitrate })
        return item.isPreparedToPlay !== false
      } catch {
        return false
      }
    })()
    preparing.set(item, promise)
    void promise.finally(() => preparing.delete(item))
    return promise
  }

  /** Mutate only the actual queue object's metadata, never the player's next manifest. */
  async function prepareQueueItem(music: MusicKitInstance, item: MediaItem, valid: () => boolean = () => true) {
    if (!await prepareMetadata(music, item, valid)) return
    if (!canPrepare(music) || !valid()) return
    await prepareAudioHead(item, music.bitrate, () => canPrepare(music) && valid())
  }

  /** Hover and press preparation must not call MusicKit's player preloader. */
  function prepareTrack(music: MusicKitInstance, track: PlayableTrack) {
    if (!canPrepare(music)) return
    const id = track.playParams.id
    const known = prepared.get(id)
    if ((known && Date.now() - known.at < FRESH_MS) || pending.has(id)) return
    const MediaItemClass = (window.MusicKit as { MediaItem?: MediaItemConstructor } | undefined)?.MediaItem
    if (typeof MediaItemClass !== "function" || typeof serviceFor(music)?.prepareForEncryptedPlayback !== "function") return
    let item: MediaItem
    try {
      item = new MediaItemClass(toQueueItem(track))
    } catch {
      return
    }
    const entry = { item, taken: false }
    pending.set(id, entry)
    void prepareMetadata(music, item, () => canPrepare(music))
      .then((ready) => {
        if (!ready) return
        void prepareAudioHead(item, music.bitrate, () => canPrepare(music))
        if (entry.taken) return
        prepared.delete(id)
        prepared.set(id, { item, at: Date.now() })
        while (prepared.size > MAX_PREPARED) prepared.delete(prepared.keys().next().value!)
      })
      .catch(() => {})
      .finally(() => pending.delete(id))
  }

  /** Consume a prepared object at most once, keeping setQueue in the synchronous click path. */
  function takePrepared(track: PlayableTrack): MediaItem | null {
    const id = track.playParams.id
    const known = prepared.get(id)
    prepared.delete(id)
    if (known && Date.now() - known.at < FRESH_MS) {
      const underway = pending.get(id)
      if (underway?.item === known.item) underway.taken = true
      return known.item
    }
    const underway = pending.get(id)
    // The getter may become true before the metadata promise settles.
    if (underway && !underway.taken && underway.item.isPreparedToPlay === true) {
      underway.taken = true
      return underway.item
    }
    return null
  }

  async function prepareNextItem(music: MusicKitInstance, item: MediaItem, valid: () => boolean) {
    const service = serviceFor(music)
    if (typeof service?.prepareToPlay !== "function") return
    try {
      if (!await refreshToken(music) || !canPrepare(music) || !valid()) return
      // Even prepared metadata still needs preloadItem to install the true next manifest.
      await service.prepareToPlay(item)
      if (item.isPreparedToPlay === false || !valid()) return
      await prepareAudioHead(item, music.bitrate, () => canPrepare(music) && valid())
    } catch {
      // MusicKit can retry its own next-item preparation later.
    }
  }

  /** Observe MusicKit directly without adding once-a-second React updates. */
  function watchQueuePreparation(music: MusicKitInstance, isStation: () => boolean) {
    const browserEvents = window
    let generation = 0
    let lastTime = music.currentPlaybackTime
    let startedAt = Date.now()
    let played = 0
    let scheduled = false
    let nextStarted: MusicKitMediaItem | null = null
    let current = music.nowPlayingItem
    const allowed = () => canPrepare(music) && !isStation() && music.isPlaying && !!music.nowPlayingItem &&
      music.repeatMode !== 1 && music.nowPlayingItem?.type !== "radioStation"
    const reset = () => {
      generation++
      lastTime = music.currentPlaybackTime
      startedAt = Date.now()
      played = 0
      scheduled = false
      nextStarted = null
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
      const version = generation
      const items = music.queue.items
      const at = music.queue.position
      if (at < 0 || at >= items.length) return
      const next = nextQueueItem(music)
      const valid = (item: MusicKitMediaItem) => generation === version && allowed() &&
        music.nowPlayingItem === current && item !== current && music.queue.items.includes(item)
      const startNext = () => {
        if (!next || next === nextStarted || next.type === "radioStation" || !valid(next)) return
        nextStarted = next
        return prepareNextItem(music, next, () => valid(next) && nextQueueItem(music) === next)
      }
      if (played >= 1 && Date.now() - startedAt >= 1000 && next?.isPreparedToPlay) void startNext()
      if (scheduled || played <= 5 || Date.now() - startedAt <= 5000) return
      scheduled = true
      const neighborAt = (index: number) => items[music.repeatMode === 2 ? (index + items.length) % items.length : index]
      const nextIndex = next ? items.indexOf(next) : at + 1
      const neighbors = [neighborAt(nextIndex + 1), neighborAt(at - 1)]
      void (async () => {
        await startNext()
        for (const item of new Set(neighbors)) {
          if (!item || item === next || item === current || item.type === "radioStation") continue
          if (!valid(item)) return
          await prepareQueueItem(music, item, () => valid(item))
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

  return { prepareQueueItem, prepareTrack, takePrepared, watchQueuePreparation }
}

export const { prepareQueueItem, prepareTrack, takePrepared, watchQueuePreparation } = createTrackPreparation()
