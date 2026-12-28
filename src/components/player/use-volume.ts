"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { rememberedAfterVolumeChange, toggleMuteVolume } from "@/lib/apple/mute-volume"
import { type MusicKitInstance, setMusicVolume } from "@/lib/apple/musickit-client"

const DEFAULT_VOLUME = 0.8

export function useVolume(music: MusicKitInstance | null) {
  const [volume, setState] = useState(DEFAULT_VOLUME)
  const latest = useRef(DEFAULT_VOLUME)
  /** Volume when mute was pressed */
  const beforeMute = useRef<number | null>(null)

  useEffect(() => {
    if (!music) return
    const sync = () => {
      latest.current = music.volume
      setState(music.volume)
    }
    music.addEventListener("playbackVolumeDidChange", sync)
    setMusicVolume(music, DEFAULT_VOLUME)
    return () => music.removeEventListener("playbackVolumeDidChange", sync)
  }, [music])

  const apply = useCallback(
    (next: number) => {
      latest.current = next
      setState(next)
      if (music) setMusicVolume(music, next)
    },
    [music]
  )

  const setVolume = useCallback(
    (next: number) => {
      const clamped = Math.min(Math.max(next, 0), 1)
      beforeMute.current = rememberedAfterVolumeChange(clamped, beforeMute.current)
      apply(clamped)
    },
    [apply]
  )

  const toggleMute = useCallback(() => {
    const next = toggleMuteVolume(latest.current, beforeMute.current)
    beforeMute.current = next.remembered
    apply(next.volume)
  }, [apply])

  return { volume, setVolume, toggleMute }
}
