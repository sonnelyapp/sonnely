"use client"

import { useEffect, useRef } from "react"

import type { MusicKitInstance } from "@/lib/apple/musickit-client"
import { findSimilarTracks } from "@/lib/apple/similar-tracks"
import { autoplaySetting } from "./autoplay"
import type { RepeatMode } from "./play-modes"
import type { PlaybackEngine } from "./use-playback-engine"

/**
 * Autoplay: once the last song starts, adds similar songs to the end, early enough that the music does not stop.
 * Off for radio and repeat, which never run out of songs.
 */
export function useAutoplay(music: MusicKitInstance | null, engine: PlaybackEngine, repeat: RepeatMode) {
  const { queue, queueIndex, station, queueId, addAutoplayed } = engine
  const enabled = autoplaySetting.useValue()
  /** The list and last song already searched for */
  const searched = useRef<string | null>(null)

  useEffect(() => {
    if (!music || !enabled || station || repeat !== "off") return
    if (queueIndex < 0 || queueIndex !== queue.length - 1) return
    const seed = queue[queueIndex]
    const key = `${queue.length}:${seed.id}`
    if (searched.current === key) return
    searched.current = key
    const searchAgainLater = () => {
      if (searched.current === key) searched.current = null
    }
    const id = queueId()
    const length = music.queue.length
    const exclude = new Set(queue.flatMap((t) => (t.playParams?.catalogId ? [t.id, t.playParams.catalogId] : [t.id])))
    findSimilarTracks(music, seed, exclude)
      .then(async (tracks) => {
        // Another list was started or a song was added during the search
        if (tracks.length === 0 || queueId() !== id || music.queue.length !== length) return
        // Autoplay was turned off or repeat turned on during the search
        if (!autoplaySetting.read() || music.repeatMode !== 0) return searchAgainLater()
        await addAutoplayed(music, tracks)
      })
      .catch((error: unknown) => {
        console.error(error)
        searchAgainLater()
      })
  }, [music, enabled, station, repeat, queue, queueIndex, queueId, addAutoplayed])
}
