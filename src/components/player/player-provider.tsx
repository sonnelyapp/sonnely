"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { songToTrack } from "@/lib/apple/convert"
import {
  type MusicKitInstance,
  type MusicKitMediaItem,
  setMusicRepeat,
  setMusicShuffle,
  setMusicVolume,
} from "@/lib/apple/musickit-client"
import type { Track } from "@/lib/types"
import {
  DEFAULT_PLAY_MODES,
  loadPlayModes,
  nextRepeat,
  type PlayModes,
  type RepeatMode,
  repeatFromMusicKit,
  repeatToMusicKit,
  savePlayModes,
} from "./play-modes"
import { useMediaSession } from "./use-media-session"

/** 목록을 통째로 재생할 때, 어디서 온 목록인지 알려주면 MusicKit이 그 앨범·플레이리스트로 재생해요 */
export type QueueSource = { kind: "album" | "playlist"; id: string }

type PlayerContextValue = {
  current: Track | null
  /** 지금 재생 목록 (현재 곡 포함) */
  queue: Track[]
  isPlaying: boolean
  /** 현재 재생 위치 (초) */
  position: number
  /** 지금 곡 길이 (초). 연결 전 미리듣기는 30초예요 */
  duration: number
  volume: number
  shuffle: boolean
  repeat: RepeatMode
  toggleShuffle: () => void
  /** 끄기 → 전체 반복 → 한 곡 반복 */
  cycleRepeat: () => void
  /** 재생 목록에 있는 곡으로 바로 넘어가요 (목록 순서는 그대로) */
  jumpTo: (track: Track) => void
  /** 재생할 수 없을 때 보여줄 한 줄 (Apple Music 연결 전 등) */
  notice: string | null
  dismissNotice: () => void
  /** 곡을 재생해요. 이미 재생 중인 곡이면 일시정지/재생을 전환해요 */
  play: (track: Track, queue?: Track[], source?: QueueSource) => void
  toggle: () => void
  next: () => void
  prev: () => void
  seek: (sec: number) => void
  setVolume: (volume: number) => void
}

const PlayerContext = createContext<PlayerContextValue | null>(null)

/** MusicKit 곡 하나를 화면용 곡으로 */
function itemToTrack(item: MusicKitMediaItem): Track | null {
  if (!item.attributes) return null
  return songToTrack({
    id: item.id,
    type: item.id.startsWith("i.") ? "library-songs" : "songs",
    attributes: item.attributes,
  })
}

function sameTrack(track: Track, id: string): boolean {
  return track.id === id || track.libraryId === id
}

const NOTICES = {
  loading: "Apple Music을 준비하고 있어요. 잠시 후 다시 눌러 주세요.",
  unavailable: "Apple Music 연결을 준비 중이에요. 곧 들을 수 있어요.",
  error: "Apple Music을 불러오지 못했어요. 새로고침해 주세요.",
  failed: "이 곡을 재생하지 못했어요.",
  unplayable: "이 곡은 한국 Apple Music에서 들을 수 없어요.",
} as const

const DEFAULT_VOLUME = 0.8

/**
 * 페이지를 이동해도 끊기지 않는 전역 플레이어. 실제 재생은 Apple의 MusicKit이 하고,
 * 여기서는 그 상태를 화면에 맞게 옮겨 담아요.
 * Apple ID를 연결하지 않으면 MusicKit이 30초 미리듣기만 들려줘요.
 */
export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { status, music } = useAppleMusic()
  const [queue, setQueue] = useState<Track[]>([])
  const [current, setCurrent] = useState<Track | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(DEFAULT_VOLUME)
  const [notice, setNotice] = useState<string | null>(null)
  const [modes, setModes] = useState<PlayModes>(DEFAULT_PLAY_MODES)
  /** 재생하려고 넘긴 곡들. MusicKit 재생 목록을 화면용 곡으로 바꿀 때 찾아 써요 */
  const knownRef = useRef(new Map<string, Track>())


  // MusicKit 상태 → 화면 상태
  useEffect(() => {
    if (!music) return
    const toTrack = (item: MusicKitMediaItem) => knownRef.current.get(item.id) ?? itemToTrack(item)
    const syncItem = () => {
      const item = music.nowPlayingItem
      if (!item) return
      const track = toTrack(item)
      if (track) setCurrent(track)
      setPosition(0)
    }
    // 셔플하면 MusicKit이 순서를 바꿔서, 다음 곡 목록은 늘 MusicKit 순서를 따라요
    const syncQueue = () => {
      const items = music.queue.items
      if (items.length > 0) setQueue(items.flatMap((item) => toTrack(item) ?? []))
    }
    const syncModes = () =>
      setModes({ shuffle: music.shuffleMode === 1, repeat: repeatFromMusicKit(music.repeatMode) })
    const onState = () => setIsPlaying(music.isPlaying)
    const onTime = () => setPosition(music.currentPlaybackTime)
    const onDuration = () => setDuration(music.currentPlaybackDuration)
    const onVolume = () => setVolumeState(music.volume)
    const onError = (event: unknown) => {
      console.error(event)
      setNotice(NOTICES.failed)
    }
    setMusicVolume(music, DEFAULT_VOLUME)
    music.addEventListener("nowPlayingItemDidChange", syncItem)
    music.addEventListener("playbackStateDidChange", onState)
    music.addEventListener("playbackTimeDidChange", onTime)
    music.addEventListener("playbackDurationDidChange", onDuration)
    music.addEventListener("playbackVolumeDidChange", onVolume)
    music.addEventListener("mediaPlaybackError", onError)
    music.addEventListener("queueItemsDidChange", syncQueue)
    music.addEventListener("shuffleModeDidChange", syncModes)
    music.addEventListener("repeatModeDidChange", syncModes)
    // 저장해 둔 셔플·반복을 걸고, 화면 버튼도 MusicKit 값에 맞춰요
    const saved = loadPlayModes()
    setMusicShuffle(music, saved.shuffle)
    setMusicRepeat(music, repeatToMusicKit(saved.repeat))
    void Promise.resolve().then(syncModes)
    return () => {
      music.removeEventListener("queueItemsDidChange", syncQueue)
      music.removeEventListener("shuffleModeDidChange", syncModes)
      music.removeEventListener("repeatModeDidChange", syncModes)
      music.removeEventListener("nowPlayingItemDidChange", syncItem)
      music.removeEventListener("playbackStateDidChange", onState)
      music.removeEventListener("playbackTimeDidChange", onTime)
      music.removeEventListener("playbackDurationDidChange", onDuration)
      music.removeEventListener("playbackVolumeDidChange", onVolume)
      music.removeEventListener("mediaPlaybackError", onError)
    }
  }, [music])

  /** MusicKit이 아직 없으면 왜 못 트는지 알려줘요 */
  const ready = useCallback((): MusicKitInstance | null => {
    if (music) return music
    setNotice(NOTICES[status === "ready" ? "error" : status])
    return null
  }, [music, status])

  const play = useCallback(
    (track: Track, newQueue?: Track[], source?: QueueSource) => {
      const mk = ready()
      if (!mk) return
      if (current && sameTrack(current, track.id)) {
        if (mk.isPlaying) mk.pause()
        else void mk.play()
        return
      }
      if (!track.playable) {
        setNotice(NOTICES.unplayable)
        return
      }
      const list = (newQueue ?? [track]).filter((t) => t.playable)
      const index = Math.max(0, list.findIndex((t) => t.id === track.id))
      for (const t of list) {
        knownRef.current.set(t.id, t)
        if (t.libraryId) knownRef.current.set(t.libraryId, t)
      }
      setQueue(list)
      setCurrent(track)
      setPosition(0)
      setDuration(track.durationSec)
      setNotice(null)
      // 앨범·플레이리스트를 빠짐없이 재생할 때는 그 목록 자체를 넘겨요 (보관함 곡도 잘 찾아요)
      const options =
        source && newQueue && list.length === newQueue.length
          ? { [source.kind]: source.id, startWith: index }
          : { songs: list.map((t) => t.id), startWith: index }
      mk.setQueue(options)
        .then(() => mk.play())
        .catch((error: unknown) => {
          console.error(error)
          setNotice(NOTICES.failed)
        })
    },
    [current, ready]
  )

  const toggle = useCallback(() => {
    if (!music || !current) return
    if (music.isPlaying) music.pause()
    else void music.play()
  }, [music, current])

  const next = useCallback(() => {
    void music?.skipToNextItem()
  }, [music])

  const prev = useCallback(() => {
    if (!music) return
    // 3초 이상 들었으면 처음으로, 아니면 이전 곡으로
    if (music.currentPlaybackTime > 3 || music.queue.position <= 0) void music.seekToTime(0)
    else void music.skipToPreviousItem()
  }, [music])

  const length = duration || current?.durationSec || 0

  const seek = useCallback(
    (sec: number) => {
      if (!music || !current) return
      const clamped = Math.min(Math.max(sec, 0), length)
      setPosition(clamped)
      void music.seekToTime(clamped)
    },
    [music, current, length]
  )

  const setVolume = useCallback(
    (v: number) => {
      const clamped = Math.min(Math.max(v, 0), 1)
      setVolumeState(clamped)
      if (music) setMusicVolume(music, clamped)
    },
    [music]
  )

  const dismissNotice = useCallback(() => setNotice(null), [])

  const updateModes = useCallback(
    (next: PlayModes) => {
      setModes(next)
      savePlayModes(next)
      if (!music) return
      setMusicShuffle(music, next.shuffle)
      setMusicRepeat(music, repeatToMusicKit(next.repeat))
    },
    [music]
  )

  const toggleShuffle = useCallback(
    () => updateModes({ ...modes, shuffle: !modes.shuffle }),
    [modes, updateModes]
  )

  const cycleRepeat = useCallback(
    () => updateModes({ ...modes, repeat: nextRepeat(modes.repeat) }),
    [modes, updateModes]
  )

  const jumpTo = useCallback(
    (track: Track) => {
      if (!music) return
      const index = music.queue.items.findIndex((item) => sameTrack(track, item.id))
      if (index >= 0) void music.changeToMediaAtIndex(index)
    },
    [music]
  )

  // 알림은 잠깐 보여주고 사라져요
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), 4000)
    return () => window.clearTimeout(id)
  }, [notice])

  const currentIndex = current ? queue.findIndex((t) => t.id === current.id) : -1
  useMediaSession({
    current,
    isPlaying,
    position,
    duration: length,
    // 전체 반복이면 마지막 곡 다음에 처음 곡이 와요
    hasNext:
      currentIndex >= 0 && (currentIndex < queue.length - 1 || (modes.repeat === "all" && queue.length > 1)),
    setPlaying: (playing) => {
      if (!music || !current) return
      if (playing) void music.play()
      else music.pause()
    },
    next,
    prev,
    seek,
  })

  const value = useMemo<PlayerContextValue>(
    () => ({
      current,
      queue,
      isPlaying,
      position,
      duration: length,
      volume,
      shuffle: modes.shuffle,
      repeat: modes.repeat,
      toggleShuffle,
      cycleRepeat,
      jumpTo,
      notice,
      dismissNotice,
      play,
      toggle,
      next,
      prev,
      seek,
      setVolume,
    }),
    [
      current,
      queue,
      isPlaying,
      position,
      length,
      volume,
      modes,
      toggleShuffle,
      cycleRepeat,
      jumpTo,
      notice,
      dismissNotice,
      play,
      toggle,
      next,
      prev,
      seek,
      setVolume,
    ]
  )

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error("usePlayer는 PlayerProvider 안에서만 쓸 수 있어요")
  return ctx
}
