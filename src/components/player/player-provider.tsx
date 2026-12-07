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

import { type PlayKind, recordPlay } from "@/lib/plays/actions"
import type { Track } from "@/lib/types"
import { useMediaSession } from "./use-media-session"

/** 지금 곡을 실제로 몇 초 들었는지 (건너뛴 구간은 빼요) */
type ListenState = {
  trackId: string | null
  duration: number
  listened: number
  last: number
  sent: Set<PlayKind>
}

const LISTEN_SECONDS = 30
const COMPLETE_RATIO = 0.8

type PlayerContextValue = {
  current: Track | null
  /** 지금 재생 목록 (현재 곡 포함) */
  queue: Track[]
  isPlaying: boolean
  /** 현재 재생 위치 (초) */
  position: number
  volume: number
  /** 곡을 재생해요. 이미 재생 중인 곡이면 일시정지/재생을 전환해요 */
  play: (track: Track, queue?: Track[]) => void
  toggle: () => void
  next: () => void
  prev: () => void
  seek: (sec: number) => void
  setVolume: (volume: number) => void
}

const PlayerContext = createContext<PlayerContextValue | null>(null)

const TICK_MS = 250

/**
 * 페이지를 이동해도 끊기지 않는 전역 플레이어.
 * 곡에 audioUrl이 있으면 실제로 재생하고, 없으면(목업) 진행 바만 움직여요.
 */
export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [queue, setQueue] = useState<Track[]>([])
  const [current, setCurrent] = useState<Track | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [volume, setVolumeState] = useState(0.8)
  const positionRef = useRef(0)
  const listenRef = useRef<ListenState>({
    trackId: null,
    duration: 0,
    listened: 0,
    last: 0,
    sent: new Set(),
  })

  /** 재생 기록은 곡마다 종류별로 1번만 보내요 (실제 음원이 있는 곡만) */
  const report = useCallback((kind: PlayKind) => {
    const s = listenRef.current
    if (!s.trackId || s.sent.has(kind)) return
    s.sent.add(kind)
    void recordPlay(s.trackId, kind)
  }, [])

  const startTrack = useCallback((track: Track) => {
    listenRef.current = {
      trackId: track.audioUrl ? track.id : null,
      duration: track.durationSec,
      listened: 0,
      last: 0,
      sent: new Set(),
    }
    positionRef.current = 0
    setCurrent(track)
    setPosition(0)
    setIsPlaying(true)
  }, [])

  const next = useCallback(() => {
    if (!current) return
    const index = queue.findIndex((t) => t.id === current.id)
    const following = index >= 0 ? queue[index + 1] : undefined
    if (following) {
      startTrack(following)
    } else {
      setIsPlaying(false)
      setPosition(0)
    }
  }, [current, queue, startTrack])

  const prev = useCallback(() => {
    if (!current) return
    // 3초 이상 들었으면 처음으로, 아니면 이전 곡으로
    if (position > 3) {
      setPosition(0)
      if (audioRef.current && current.audioUrl) audioRef.current.currentTime = 0
      listenRef.current.last = 0
      return
    }
    const index = queue.findIndex((t) => t.id === current.id)
    const previous = index > 0 ? queue[index - 1] : undefined
    if (previous) startTrack(previous)
    else setPosition(0)
  }, [current, position, queue, startTrack])

  const play = useCallback(
    (track: Track, newQueue?: Track[]) => {
      if (current?.id === track.id) {
        setIsPlaying((p) => !p)
        return
      }
      setQueue(newQueue ?? [track])
      startTrack(track)
    },
    [current, startTrack]
  )

  const toggle = useCallback(() => {
    if (current) setIsPlaying((p) => !p)
  }, [current])

  const seek = useCallback(
    (sec: number) => {
      if (!current) return
      const clamped = Math.min(Math.max(sec, 0), current.durationSec)
      setPosition(clamped)
      // 건너뛴 구간은 들은 시간에 넣지 않아요
      listenRef.current.last = clamped
      if (audioRef.current && current.audioUrl) audioRef.current.currentTime = clamped
    },
    [current]
  )

  const setVolume = useCallback((v: number) => {
    setVolumeState(Math.min(Math.max(v, 0), 1))
  }, [])

  // 곡이 끝났을 때 최신 next를 부르기 위한 참조
  const nextRef = useRef(next)
  useEffect(() => {
    nextRef.current = next
  }, [next])

  // 실제 오디오 요소는 브라우저에서 한 번만 만들어요
  useEffect(() => {
    const audio = new Audio()
    audio.preload = "metadata"
    const onTime = () => {
      setPosition(audio.currentTime)
      const s = listenRef.current
      const delta = audio.currentTime - s.last
      s.last = audio.currentTime
      // 정상 재생이면 한 번에 1초 안쪽으로 흘러요. 그보다 크면 건너뛴 것
      if (delta > 0 && delta < 1.5) {
        s.listened += delta
        if (s.listened >= Math.min(LISTEN_SECONDS, s.duration - 1)) report("listen30")
      }
    }
    // 전화가 오거나 이어폰이 빠져서 브라우저가 직접 멈췄을 때도 버튼 모양을 맞춰요
    const onPause = () => {
      if (!audio.ended) setIsPlaying(false)
    }
    const onEnded = () => {
      const s = listenRef.current
      if (s.listened >= s.duration * COMPLETE_RATIO) report("complete")
      nextRef.current()
    }
    audio.addEventListener("timeupdate", onTime)
    audio.addEventListener("ended", onEnded)
    audio.addEventListener("pause", onPause)
    audioRef.current = audio
    return () => {
      audio.pause()
      audio.removeEventListener("timeupdate", onTime)
      audio.removeEventListener("ended", onEnded)
      audio.removeEventListener("pause", onPause)
      audioRef.current = null
    }
  }, [report])

  // 곡이 바뀌면 음원 주소 교체
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (current?.audioUrl) {
      audio.src = current.audioUrl
    } else {
      audio.removeAttribute("src")
      audio.load()
    }
  }, [current])

  // 재생/일시정지 반영
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !current?.audioUrl) return
    if (isPlaying) {
      audio
        .play()
        .then(() => report("start"))
        .catch(() => setIsPlaying(false))
    } else {
      audio.pause()
    }
  }, [isPlaying, current, report])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  useEffect(() => {
    positionRef.current = position
  }, [position])

  // 목업 곡: 음원이 없으니 진행 바만 움직여요
  useEffect(() => {
    if (!isPlaying || !current || current.audioUrl) return
    const id = window.setInterval(() => {
      const nextPos = positionRef.current + TICK_MS / 1000
      if (nextPos >= current.durationSec) {
        positionRef.current = current.durationSec
        nextRef.current()
      } else {
        positionRef.current = nextPos
        setPosition(nextPos)
      }
    }, TICK_MS)
    return () => window.clearInterval(id)
  }, [isPlaying, current])

  const currentIndex = current ? queue.findIndex((t) => t.id === current.id) : -1
  useMediaSession({
    audioRef,
    current,
    isPlaying,
    position,
    hasNext: currentIndex >= 0 && currentIndex < queue.length - 1,
    setPlaying: (playing) => {
      if (current) setIsPlaying(playing)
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
      volume,
      play,
      toggle,
      next,
      prev,
      seek,
      setVolume,
    }),
    [current, queue, isPlaying, position, volume, play, toggle, next, prev, seek, setVolume]
  )

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error("usePlayer는 PlayerProvider 안에서만 쓸 수 있어요")
  return ctx
}
