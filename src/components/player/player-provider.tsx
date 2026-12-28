"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { type MusicKitInstance, setMusicRepeat } from "@/lib/apple/musickit-client"
import { createPlaybackClock } from "@/lib/apple/playback-clock"
import { prepareTrack } from "@/lib/apple/prepare"
import { findInList } from "@/lib/apple/queue-tracks"
import { useT } from "@/lib/i18n/locale"
import { isPlayable, type Station, type Track } from "@/lib/types"
import { loadPlayModes, repeatToMusicKit } from "./play-modes"
import { PlaybackPositionContext, PlayerContext, type PlayerContextValue } from "./player-context"
import { useAutoplay } from "./use-autoplay"
import { DiscordPresenceContext, useDiscordPresence } from "./use-discord-presence"
import { useMediaSession } from "./use-media-session"
import { usePlayModes } from "./use-play-modes"
import { usePlaybackEngine } from "./use-playback-engine"
import { useTrayControls } from "./use-tray-controls"
import { useVolume } from "./use-volume"

/** The audio element MusicKit plays through (its own id) */
const MEDIA_ELEMENT_ID = "apple-music-player"
const NOTICE_MS = 4000
/** Previous goes to the start of a song that has played for longer than this */
const RESTART_AFTER_SEC = 3

/** The player for every page. Playback itself is in use-playback-engine.ts */
export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { status, music } = useAppleMusic()
  const notices = useT().notices

  const [notice, setNotice] = useState<string | null>(null)
  const dismissNotice = useCallback(() => setNotice(null), [])
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(id)
  }, [notice])

  const engine = usePlaybackEngine(music, setNotice)
  const { queue, queueIndex, current, station, autoplayed, isPlaying, loading, position } = engine
  const {
    startFresh,
    resumeOrPause,
    startSongs,
    startStation,
    seekTo,
    addToQueue,
    isStarting,
    canResume,
    needsNewQueue,
  } = engine
  const { volume, setVolume, toggleMute } = useVolume(music)
  const { modes, updateModes, toggleShuffle, cycleRepeat } = usePlayModes(music)
  useAutoplay(music, engine, modes.repeat)

  /** Live radio cannot be skipped or rewound */
  const live = station?.isLive === true
  const duration = engine.duration || current?.durationSec || 0

  /** MusicKit, or a notice about why there is none yet */
  const ready = useCallback((): MusicKitInstance | null => {
    if (!music) setNotice(notices[status === "ready" ? "error" : status])
    return music
  }, [music, status, notices])

  const play = useCallback(
    (track: Track, list: Track[] = [track], position?: number) => {
      const mk = ready()
      if (!mk) return
      const { playable, index, repeated } = findInList(track, list, position)
      if (current?.id === track.id) {
        // A second press while the song loads would pause it before any sound
        if (isStarting()) return
        // When the list has the song more than once, only the row that is playing pauses it
        const sameSpot = mk.queue.position === index && mk.queue.length === playable.length
        if (canResume(mk) && (!repeated || sameSpot)) {
          resumeOrPause(mk)
          return
        }
      }
      if (!isPlayable(track)) {
        setNotice(notices.unplayable)
        return
      }
      if (index < 0) void startSongs(mk, [track], 0, track)
      else void startSongs(mk, playable, index, track)
    },
    [current, notices, ready, isStarting, canResume, resumeOrPause, startSongs]
  )

  const playOnRepeat = useCallback(
    (tracks: Track[]) => {
      const mk = ready()
      const songs = tracks.filter(isPlayable)
      if (!mk || songs.length === 0) return false
      updateModes({ repeat: "all" })
      // While a station plays MusicKit ignores repeatMode, so set it again once the songs have taken over
      void startSongs(mk, songs, 0, songs[0]).then(() =>
        setMusicRepeat(mk, repeatToMusicKit(loadPlayModes().repeat))
      )
      return true
    },
    [ready, startSongs, updateModes]
  )

  const playStation = useCallback(
    (target: Station) => {
      const mk = ready()
      if (!mk) return
      if (station?.id === target.id) {
        if (isStarting()) return
        if (canResume(mk)) {
          resumeOrPause(mk)
          return
        }
      }
      // Radio has no previews, so it needs an Apple ID
      if (!mk.isAuthorized) {
        setNotice(notices.radioSignIn)
        return
      }
      void startStation(mk, target)
    },
    [station, notices, ready, isStarting, canResume, resumeOrPause, startStation]
  )

  const prepare = useCallback(
    (track: Track) => {
      if (music && isPlayable(track) && current?.id !== track.id) prepareTrack(music, track)
    },
    [music, current]
  )

  const toggle = useCallback(() => {
    if (music) resumeOrPause(music)
  }, [music, resumeOrPause])

  const next = useCallback(() => {
    if (music && !live) void startFresh(() => music.skipToNextItem())
  }, [music, live, startFresh])

  const prev = useCallback(() => {
    if (!music || live) return
    // A station has no previous song
    if (!station && music.currentPlaybackTime <= RESTART_AFTER_SEC && music.queue.position > 0) {
      void startFresh(() => music.skipToPreviousItem())
    } else if (canResume(music)) {
      music.seekToTime(0).catch((error: unknown) => console.error(error))
    } else {
      resumeOrPause(music)
    }
  }, [music, live, station, canResume, resumeOrPause, startFresh])

  const seek = useCallback(
    (sec: number) => {
      if (music?.nowPlayingItem && !live) seekTo(music, Math.min(Math.max(sec, 0), duration))
    },
    [music, duration, live, seekTo]
  )

  // MusicKit's whole seconds and the audio element's time, read together, give the exact time in the song
  const clockRef = useRef(createPlaybackClock())
  const readPlaybackTime = useCallback(() => {
    if (!music) return 0
    const el = document.getElementById(MEDIA_ELEMENT_ID)
    return clockRef.current({
      key: music.nowPlayingItem?.id ?? null,
      mediaTime: el instanceof HTMLMediaElement ? el.currentTime : null,
      roughTime: music.currentPlaybackTime,
    })
  }, [music])

  const jumpTo = useCallback(
    (index: number) => {
      if (music) void startFresh(() => music.changeToMediaAtIndex(index))
    },
    [music, startFresh]
  )

  const enqueue = useCallback(
    (track: Track, where: "next" | "later") => {
      const mk = ready()
      if (!mk) return
      if (!isPlayable(track)) setNotice(notices.unplayable)
      else if (station) setNotice(notices.radioQueue)
      else if (needsNewQueue(mk)) play(track)
      else void addToQueue(mk, track, where)
    },
    [ready, station, notices, needsNewQueue, play, addToQueue]
  )
  const playNext = useCallback((track: Track) => enqueue(track, "next"), [enqueue])
  const playLater = useCallback((track: Track) => enqueue(track, "later"), [enqueue])

  const removeFromQueue = useCallback(
    (index: number) => {
      if (music && index > music.queue.position) music.queue.splice(index, 1)
    },
    [music]
  )

  const moveInQueue = useCallback(
    (from: number, to: number) => {
      if (!music) return
      const at = music.queue.position
      if (from === to || from <= at || to <= at) return
      music.queue.splice(to, 0, music.queue.splice(from, 1))
    },
    [music]
  )

  useTrayControls({ toggle, next, prev })
  const discord = useDiscordPresence({ current, isPlaying, loading, position, duration, live })
  useMediaSession({
    current,
    isPlaying,
    position,
    duration,
    // With repeat-all the first song comes after the last one
    hasNext: station
      ? !live
      : queueIndex >= 0 && (queueIndex < queue.length - 1 || (modes.repeat === "all" && queue.length > 1)),
    setPlaying: (playing) => {
      if (playing !== isPlaying) toggle()
    },
    next,
    prev,
    seek,
  })

  // Every name here must also be in the list below. position is left out on purpose (see player-context.ts)
  const value = useMemo<PlayerContextValue>(
    () => ({
      current,
      queue,
      queueIndex,
      autoplayed,
      isPlaying,
      loading,
      readPlaybackTime,
      duration,
      volume,
      shuffle: modes.shuffle,
      repeat: modes.repeat,
      toggleShuffle,
      cycleRepeat,
      jumpTo,
      playNext,
      playLater,
      removeFromQueue,
      moveInQueue,
      notice,
      notify: setNotice,
      dismissNotice,
      play,
      playOnRepeat,
      prepare,
      station,
      playStation,
      toggle,
      next,
      prev,
      seek,
      setVolume,
      toggleMute,
    }),
    [
      current,
      queue,
      queueIndex,
      autoplayed,
      isPlaying,
      loading,
      readPlaybackTime,
      duration,
      volume,
      modes,
      toggleShuffle,
      cycleRepeat,
      jumpTo,
      playNext,
      playLater,
      removeFromQueue,
      moveInQueue,
      notice,
      dismissNotice,
      play,
      playOnRepeat,
      prepare,
      station,
      playStation,
      toggle,
      next,
      prev,
      seek,
      setVolume,
      toggleMute,
    ]
  )

  return (
    <PlayerContext value={value}>
      <PlaybackPositionContext value={position}>
        <DiscordPresenceContext value={discord}>{children}</DiscordPresenceContext>
      </PlaybackPositionContext>
    </PlayerContext>
  )
}
