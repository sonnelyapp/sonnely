"use client"

import { type RefObject, useEffect, useRef } from "react"

import type { Track } from "@/lib/types"

/** 커버가 없는 곡은 Loop 아이콘을 대신 보여줘요 */
const FALLBACK_ARTWORK = "/apple-icon"
const SKIP_SECONDS = 10

type Options = {
  audioRef: RefObject<HTMLAudioElement | null>
  current: Track | null
  isPlaying: boolean
  position: number
  hasNext: boolean
  setPlaying: (playing: boolean) => void
  next: () => void
  prev: () => void
  seek: (sec: number) => void
}

/**
 * 잠금화면 · 알림창 · 이어폰 버튼 · 키보드 미디어 키로 Loop를 조작하게 해요 (Media Session).
 * 브라우저가 지원하지 않으면 아무것도 하지 않아요.
 */
export function useMediaSession({
  audioRef,
  current,
  isPlaying,
  position,
  hasNext,
  setPlaying,
  next,
  prev,
  seek,
}: Options) {
  // 버튼 처리기는 한 번만 걸고, 안에서는 늘 최신 함수를 불러요
  const latest = useRef({ setPlaying, next, prev, seek, position })
  useEffect(() => {
    latest.current = { setPlaying, next, prev, seek, position }
  })

  // 곡 정보: 제목 · 아티스트 · 커버
  useEffect(() => {
    if (!("mediaSession" in navigator)) return
    if (!current) {
      navigator.mediaSession.metadata = null
      return
    }
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.artist.name,
      album: "Loop",
      artwork: [{ src: current.coverUrl ?? new URL(FALLBACK_ARTWORK, location.origin).href }],
    })
  }, [current])

  useEffect(() => {
    if (!("mediaSession" in navigator)) return
    navigator.mediaSession.playbackState = current ? (isPlaying ? "playing" : "paused") : "none"
  }, [current, isPlaying])

  // 버튼 처리기
  useEffect(() => {
    if (!("mediaSession" in navigator)) return
    const ms = navigator.mediaSession
    const handlers: [MediaSessionAction, MediaSessionActionHandler | null][] = [
      ["play", () => latest.current.setPlaying(true)],
      ["pause", () => latest.current.setPlaying(false)],
      ["stop", () => latest.current.setPlaying(false)],
      ["previoustrack", () => latest.current.prev()],
      // 다음 곡이 없으면 버튼을 숨겨요
      ["nexttrack", hasNext ? () => latest.current.next() : null],
      ["seekto", (d) => d.seekTime !== undefined && latest.current.seek(d.seekTime)],
      ["seekbackward", (d) => latest.current.seek(latest.current.position - (d.seekOffset ?? SKIP_SECONDS))],
      ["seekforward", (d) => latest.current.seek(latest.current.position + (d.seekOffset ?? SKIP_SECONDS))],
    ]
    for (const [action, handler] of handlers) {
      try {
        ms.setActionHandler(action, handler)
      } catch {
        // 이 브라우저가 모르는 버튼이면 건너뛰어요
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          ms.setActionHandler(action, null)
        } catch {}
      }
    }
  }, [hasNext])

  // 잠금화면 진행 바: 곡이 바뀌거나, 재생/정지하거나, 건너뛸 때만 맞춰요.
  // 그 사이는 브라우저가 알아서 흘려요.
  const synced = useRef<{ id: string; playing: boolean; pos: number; at: number } | null>(null)
  useEffect(() => {
    if (!("mediaSession" in navigator) || !current) return
    const audio = audioRef.current
    const duration =
      audio && Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : current.durationSec
    if (!(duration > 0)) return
    const now = performance.now()
    const s = synced.current
    const fresh =
      s &&
      s.id === current.id &&
      s.playing === isPlaying &&
      Math.abs(s.pos + (s.playing ? (now - s.at) / 1000 : 0) - position) < 2
    if (fresh) return
    try {
      navigator.mediaSession.setPositionState({
        duration,
        position: Math.min(Math.max(position, 0), duration),
        playbackRate: 1,
      })
      synced.current = { id: current.id, playing: isPlaying, pos: position, at: now }
    } catch {}
  }, [audioRef, current, isPlaying, position])
}
