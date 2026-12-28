"use client"

import { createContext, useContext } from "react"

import type { Station, Track } from "@/lib/types"
import type { RepeatMode } from "./play-modes"

export type PlayerContextValue = {
  current: Track | null
  /** The current queue with the current song in it. In MusicKit's order when shuffled */
  queue: Track[]
  /** Place of the current song in the queue. An id would be ambiguous when a song is in it twice */
  queueIndex: number
  /** Ids of the songs autoplay added, for the "Autoplay" heading in Up Next */
  autoplayed: ReadonlySet<string>
  isPlaying: boolean
  /** A song was picked but there is no sound yet. The first song can take a few seconds */
  loading: boolean
  /**
   * The exact time in the song in seconds, measured on every call (lib/apple/playback-clock.ts).
   * For drawing every frame, like lyrics. usePlaybackPosition() only moves once a second.
   */
  readPlaybackTime: () => number
  /** Length of the current song in seconds. 30 for previews */
  duration: number
  volume: number
  shuffle: boolean
  repeat: RepeatMode
  toggleShuffle: () => void
  /** Off, then all, then one */
  cycleRepeat: () => void
  /** Moves to a song in the queue without changing its order */
  jumpTo: (index: number) => void
  /** Adds the song right after the current one, or plays it when nothing is playing */
  playNext: (track: Track) => void
  /** Adds the song to the end of the queue, or plays it when nothing is playing */
  playLater: (track: Track) => void
  /** Only songs after the current one can be removed */
  removeFromQueue: (index: number) => void
  /** Only songs after the current one can be moved */
  moveInQueue: (from: number, to: number) => void
  /** The line shown above the player bar for a moment */
  notice: string | null
  notify: (message: string) => void
  dismissNotice: () => void
  /**
   * Plays the song and then the rest of the queue. Pauses or resumes when it is already the current song.
   * position is the clicked row, which tells two equal songs in a list apart.
   */
  play: (track: Track, queue?: Track[], position?: number) => void
  /** Plays these songs from the first one with repeat-all on. False if playback could not start */
  playOnRepeat: (tracks: Track[]) => boolean
  /** Gets a song ready on hover so a click starts it right away (lib/apple/prepare.ts) */
  prepare: (track: Track) => void
  /** The radio station that is playing. Null while a song plays */
  station: Station | null
  /** Plays the station. Pauses or resumes when it is already the current one */
  playStation: (station: Station) => void
  toggle: () => void
  next: () => void
  prev: () => void
  seek: (sec: number) => void
  setVolume: (volume: number) => void
  /** Mutes, or unmutes to the volume from when mute was pressed (0.8 if the volume reached 0 another way) */
  toggleMute: () => void
}

export const PlayerContext = createContext<PlayerContextValue | null>(null)

/** Apart from PlayerContext because it changes every second, which would redraw every song row on the page */
export const PlaybackPositionContext = createContext(0)

export function usePlayer(): PlayerContextValue {
  const player = useContext(PlayerContext)
  if (!player) throw new Error("usePlayer must be used inside PlayerProvider")
  return player
}

/** Playback position in whole seconds. Every component that calls this is redrawn once a second */
export function usePlaybackPosition(): number {
  return useContext(PlaybackPositionContext)
}
