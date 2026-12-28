"use client"

import { useCallback, useEffect, useState } from "react"

import { type MusicKitInstance, setMusicRepeat, setMusicShuffle } from "@/lib/apple/musickit-client"
import {
  DEFAULT_PLAY_MODES,
  loadPlayModes,
  nextRepeat,
  type PlayModes,
  repeatFromMusicKit,
  repeatToMusicKit,
  savePlayModes,
} from "./play-modes"

function applyModes(music: MusicKitInstance, modes: PlayModes) {
  setMusicShuffle(music, modes.shuffle)
  setMusicRepeat(music, repeatToMusicKit(modes.repeat))
}

/** Shuffle and repeat: saved on this device, and kept in step with MusicKit */
export function usePlayModes(music: MusicKitInstance | null) {
  const [modes, setModes] = useState<PlayModes>(DEFAULT_PLAY_MODES)

  useEffect(() => {
    if (!music) return
    const sync = () => setModes({ shuffle: music.shuffleMode === 1, repeat: repeatFromMusicKit(music.repeatMode) })
    music.addEventListener("shuffleModeDidChange", sync)
    music.addEventListener("repeatModeDidChange", sync)
    applyModes(music, loadPlayModes())
    void Promise.resolve().then(sync)
    return () => {
      music.removeEventListener("shuffleModeDidChange", sync)
      music.removeEventListener("repeatModeDidChange", sync)
    }
  }, [music])

  const updateModes = useCallback(
    (change: Partial<PlayModes>) => {
      const next = { ...modes, ...change }
      setModes(next)
      savePlayModes(next)
      if (music) applyModes(music, next)
    },
    [music, modes]
  )
  const toggleShuffle = useCallback(() => updateModes({ shuffle: !modes.shuffle }), [modes, updateModes])
  const cycleRepeat = useCallback(() => updateModes({ repeat: nextRepeat(modes.repeat) }), [modes, updateModes])

  return { modes, updateModes, toggleShuffle, cycleRepeat }
}
