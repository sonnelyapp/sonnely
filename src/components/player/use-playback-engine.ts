"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { songToTrack, stationAsTrack } from "@/lib/apple/convert"
import { warmUpDrm } from "@/lib/apple/drm-warmup"
import { keepPlaybackConnectionsWarm } from "@/lib/apple/keep-warm"
import { isAppleAuthError } from "@/lib/apple/music-request"
import {
  type MusicKitInstance,
  type MusicKitMediaItem,
  PLAYBACK_ENDED,
  PLAYBACK_LOADING,
  PLAYBACK_PAUSED,
  PLAYBACK_PLAYING,
  toQueueItem,
} from "@/lib/apple/musickit-client"
import { takeExpiredAsset } from "@/lib/apple/playback-fetch"
import { createPlaybackRecovery, isRetryablePlaybackError, playbackErrorName } from "@/lib/apple/playback-recovery"
import { watchQueuePreparation } from "@/lib/apple/prepare"
import { shouldStartNewQueueOnAdd } from "@/lib/apple/queue-add"
import { type KnownTracks, rememberTrack } from "@/lib/apple/queue-tracks"
import { startQueue } from "@/lib/apple/start-queue"
import { useT } from "@/lib/i18n/locale"
import { isPlayable, type PlayableTrack, type Station, type Track } from "@/lib/types"

/** The first song can take 2 to 7 seconds to arrive from Apple (measured 2026-12-10), so wait well past that */
const STALL_TIMEOUT_MS = 20_000
/** Playback that moved this far is healthy again */
const HEALTHY_AFTER_SEC = 2

const eventState = (event: unknown) => (event as { state?: number } | undefined)?.state

export type PlaybackEngine = ReturnType<typeof usePlaybackEngine>

/**
 * Mirrors what MusicKit plays into React state, and starts, resumes and recovers playback.
 * MusicKit does the playing. The buttons built on this are in player-provider.tsx.
 */
export function usePlaybackEngine(music: MusicKitInstance | null, notify: (message: string | null) => void) {
  const { reportAuthError } = useAppleMusic()
  const notices = useT().notices
  const latest = useRef({ reportAuthError, notices })
  useEffect(() => {
    latest.current = { reportAuthError, notices }
  })

  const [queue, setQueue] = useState<Track[]>([])
  const [queueIndex, setQueueIndex] = useState(-1)
  const [current, setCurrent] = useState<Track | null>(null)
  const [station, setStation] = useState<Station | null>(null)
  const [autoplayed, setAutoplayed] = useState<ReadonlySet<string>>(() => new Set())
  const [isPlaying, setIsPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)

  /** The station for event handlers */
  const stationRef = useRef<Station | null>(null)
  /** Replaced with every new queue, so it also tells one queue from the next */
  const knownRef = useRef<KnownTracks>(new Map())
  /** The list for restarts made from event handlers */
  const queueRef = useRef<{ queue: Track[]; index: number }>({ queue: [], index: -1 })
  useEffect(() => {
    queueRef.current = { queue, index: queueIndex }
  }, [queue, queueIndex])

  /**
   * True from the click until sound. MusicKit briefly reports "paused" while it replaces the queue,
   * so its state alone does not tell whether a song is still loading.
   */
  const startingRef = useRef(false)
  /** MusicKit is fetching audio. It briefly reports "playing" before that, so startingRef alone is not enough */
  const bufferingRef = useRef(false)
  /** Playback broke and is not coming back by itself: play and resume must start the song over */
  const brokenRef = useRef(false)
  /** False after a pause, so a late error never starts music the user stopped */
  const wantsPlayingRef = useRef(false)
  /** Last heard second of the current song, to pick up from there */
  const heardRef = useRef(0)
  /** Set while a restarted song still has to jump back to where it broke */
  const healthyFromRef = useRef(0)
  /** True from a playback failure until recovery succeeds, gives up, or is reset */
  const retryingRef = useRef(false)
  /** Identifies the newest start; a rejection from an older one is not a failure of the current song */
  const startIdRef = useRef(0)
  const recoveryRef = useRef<ReturnType<typeof createPlaybackRecovery> | null>(null)
  const restartRef = useRef<((from: "current" | "first", rebuild: boolean) => void) | null>(null)

  /** Bumped on every start so the stall watchdog below counts from the newest one */
  const [startCount, setStartCount] = useState(0)
  const startLoading = useCallback(() => {
    startingRef.current = true
    setLoading(true)
    setStartCount((n) => n + 1)
  }, [])
  const stopLoading = useCallback(() => {
    startingRef.current = false
    bufferingRef.current = false
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!music) return
    const stopWarmUp = warmUpDrm(music)
    const stopPreparing = watchQueuePreparation(music, () => stationRef.current !== null)
    // Open connections to Apple's playback servers make a clicked song start right away
    const stopKeepWarm = keepPlaybackConnectionsWarm(music)
    return () => {
      stopWarmUp()
      stopPreparing()
      stopKeepWarm()
    }
  }, [music])

  /** Runs a MusicKit call that starts a song and sends its failure to recovery */
  const attempt = useCallback((start: () => Promise<unknown>) => {
    const id = ++startIdRef.current
    brokenRef.current = false
    wantsPlayingRef.current = true
    return start().then(
      () => id === startIdRef.current,
      (error: unknown) => {
        if (id !== startIdRef.current || (error as { name?: string } | null)?.name === "AbortError") return false
        console.error(error)
        recoveryRef.current?.failed(error)
        return false
      }
    )
  }, [])

  /** The user chose what to play: forget earlier failures */
  const startFresh = useCallback(
    (start: () => Promise<unknown>) => {
      recoveryRef.current?.reset()
      retryingRef.current = false
      heardRef.current = 0
      healthyFromRef.current = 0
      return attempt(start)
    },
    [attempt]
  )

  const toTrack = useCallback((item: MusicKitMediaItem): Track | null => {
    if (item.type === "radioStation") return stationRef.current && stationAsTrack(stationRef.current)
    return knownRef.current.get(item.id) ?? songToTrack(item)
  }, [])

  // MusicKit's events
  useEffect(() => {
    if (!music) return
    const syncItem = () => {
      const item = music.nowPlayingItem
      if (!item) return
      const track = toTrack(item)
      if (track) setCurrent(track)
      setPosition(0)
      heardRef.current = 0
    }
    const syncQueue = () => {
      const items = music.queue.items
      // The queue is empty for a moment while it is being replaced
      if (items.length > 0) setQueue(items.flatMap((item) => toTrack(item) ?? []))
      setQueueIndex(music.queue.position)
    }
    const syncIndex = () => setQueueIndex(music.queue.position)
    const onState = (event: unknown) => {
      setIsPlaying(music.isPlaying)
      const state = eventState(event)
      if (state === PLAYBACK_PLAYING) {
        wantsPlayingRef.current = true
        retryingRef.current = false
        stopLoading()
      } else if (state !== undefined && PLAYBACK_LOADING.includes(state)) {
        bufferingRef.current = true
        setLoading(true)
      } else if (!startingRef.current) {
        if (state === PLAYBACK_PAUSED) wantsPlayingRef.current = false
        bufferingRef.current = false
        setLoading(false)
      }
    }
    // MusicKit stops after a 30-second preview instead of moving on, so start the next song here
    const onPreviewEnded = (event: unknown) => {
      if (!music.previewOnly || eventState(event) !== PLAYBACK_ENDED) return
      const at = music.queue.position
      const last = music.queue.length - 1
      const target = music.repeatMode === 1 ? at : at < last ? at + 1 : music.repeatMode === 2 ? 0 : -1
      if (target >= 0) void startFresh(() => music.changeToMediaAtIndex(target))
    }
    const onTime = () => {
      const time = music.currentPlaybackTime
      setPosition(time)
      if (!music.isPlaying || time <= 0) return
      heardRef.current = time
      brokenRef.current = false
      healthyFromRef.current = Math.min(healthyFromRef.current, time)
      if (time >= healthyFromRef.current + HEALTHY_AFTER_SEC) recoveryRef.current?.reset()
    }
    const onDuration = () => setDuration(music.currentPlaybackDuration)
    const onError = (event: unknown) => {
      console.error(event)
      recoveryRef.current?.failed(event)
      // Shows the "connection lost" banner when the Apple login is what broke
      if (isAppleAuthError(event)) latest.current.reportAuthError()
    }

    const listeners = [
      ["nowPlayingItemDidChange", syncItem],
      ["queueItemsDidChange", syncQueue],
      ["queuePositionDidChange", syncIndex],
      ["playbackStateDidChange", onState],
      ["playbackStateDidChange", onPreviewEnded],
      ["playbackTimeDidChange", onTime],
      ["playbackDurationDidChange", onDuration],
      ["mediaPlaybackError", onError],
    ] as const
    for (const [name, fn] of listeners) music.addEventListener(name, fn)
    return () => {
      for (const [name, fn] of listeners) music.removeEventListener(name, fn)
    }
  }, [music, toTrack, startFresh, stopLoading])

  // Starting a broken song over
  useEffect(() => {
    if (!music) return
    const restart = (from: "current" | "first", rebuild: boolean) => {
      const { queue: list, index } = queueRef.current
      const at = from === "first" ? 0 : Math.max(index, 0)
      const resumeAt = from === "first" ? 0 : heardRef.current
      const target = stationRef.current
      startLoading()
      void attempt(() => {
        if (target) return music.setQueue({ station: target.id, startPlaying: true })
        // Rebuilding drops song data MusicKit fetched earlier, in case that is what went stale
        if (rebuild && list.length > 0 && list.every(isPlayable)) return startQueue(music, list, at)
        return music.changeToMediaAtIndex(at)
      }).then((started) => {
        if (!started || target || resumeAt < HEALTHY_AFTER_SEC) return
        healthyFromRef.current = resumeAt
        return music.seekToTime(resumeAt)
      }).catch((error: unknown) => console.error(error))
    }
    const recovery = createPlaybackRecovery({
      restart: (count) => {
        // An expired audio URL fails again unless the song data is fetched anew
        const expired = takeExpiredAsset()
        restart("current", expired || count > 1)
      },
      onRetrying: () => {
        retryingRef.current = true
        startLoading()
      },
      onGiveUp: (error) => {
        retryingRef.current = false
        stopLoading()
        brokenRef.current = true
        const text = latest.current.notices
        if (playbackErrorName(error) === "DEVICE_LIMIT") notify(text.deviceLimit)
        else if (isRetryablePlaybackError(error)) notify(text.interrupted)
        else notify(text.failed)
      },
      isOnline: () => navigator.onLine,
    })
    restartRef.current = restart
    recoveryRef.current = {
      ...recovery,
      failed: (error: unknown) => {
        // Broke while paused: stay quiet, the next press starts it over
        if (!wantsPlayingRef.current) {
          brokenRef.current = true
          stopLoading()
          return
        }
        recovery.failed(error)
      },
    }
    window.addEventListener("online", recovery.online)
    return () => {
      window.removeEventListener("online", recovery.online)
      recovery.reset()
      recoveryRef.current = null
      restartRef.current = null
    }
  }, [music, attempt, startLoading, stopLoading, notify])

  // Nothing arrived for a while: treat it as a failure instead of spinning forever
  useEffect(() => {
    if (!loading) return
    const id = window.setTimeout(() => {
      // A retry that is already waiting (offline, for example) ignores this
      recoveryRef.current?.failed(new Error("Playback stalled"))
    }, STALL_TIMEOUT_MS)
    return () => window.clearTimeout(id)
  }, [loading, startCount, current])

  /** Play or pause. A song that broke or a list that ended has nothing to resume, so start it again */
  const resumeOrPause = useCallback(
    (mk: MusicKitInstance) => {
      if (startingRef.current || bufferingRef.current) return
      if (brokenRef.current || !mk.nowPlayingItem) {
        if (mk.queue.length === 0 && !stationRef.current) return
        const broken = brokenRef.current
        recoveryRef.current?.reset()
        restartRef.current?.(broken ? "current" : "first", broken)
      } else if (mk.isPlaying) {
        wantsPlayingRef.current = false
        mk.pause()
      } else {
        void attempt(() => mk.play())
      }
    },
    [attempt]
  )

  /** Shows the new queue right away, before MusicKit has loaded it */
  const show = useCallback(
    (next: { station: Station | null; queue: PlayableTrack[]; index: number; track: Track; duration: number }) => {
      const known: KnownTracks = new Map()
      for (const track of next.queue) rememberTrack(known, track)
      knownRef.current = known
      stationRef.current = next.station
      setStation(next.station)
      setAutoplayed(new Set())
      setQueue(next.queue)
      setQueueIndex(next.index)
      setCurrent(next.track)
      setPosition(0)
      setDuration(next.duration)
      notify(null)
      startLoading()
    },
    [notify, startLoading]
  )

  /** Replaces the queue with these songs and starts at index, showing track as the current one */
  const startSongs = useCallback(
    (mk: MusicKitInstance, queue: PlayableTrack[], index: number, track: Track) => {
      show({ station: null, queue, index, track, duration: track.durationSec })
      return startFresh(() => startQueue(mk, queue, index))
    },
    [show, startFresh]
  )

  const startStation = useCallback(
    (mk: MusicKitInstance, target: Station) => {
      // The station stands in until its first song arrives
      show({ station: target, queue: [], index: -1, track: stationAsTrack(target), duration: 0 })
      return startFresh(() => mk.setQueue({ station: target.id, startPlaying: true }))
    },
    [show, startFresh]
  )

  const seekTo = useCallback((mk: MusicKitInstance, seconds: number) => {
    setPosition(seconds)
    mk.seekToTime(seconds).catch((error: unknown) => console.error(error))
  }, [])

  /** Adds a song to the queue that is playing */
  const addToQueue = useCallback(
    async (mk: MusicKitInstance, track: PlayableTrack, where: "next" | "later") => {
      const known = knownRef.current
      rememberTrack(known, track)
      const options = { items: [toQueueItem(track)] }
      try {
        await (where === "next" ? mk.playNext(options) : mk.playLater(options))
      } catch (error) {
        console.error(error)
        notify(latest.current.notices.failed)
        return
      }
      notify(where === "next" ? latest.current.notices.playNext : latest.current.notices.playLater)
      if (knownRef.current !== known) return
      // Keep the list used to rebuild the queue after recovery gave up in step with MusicKit
      const list = mk.queue.items.flatMap((item) => toTrack(item) ?? [])
      if (list.length === 0) return
      queueRef.current = { queue: list, index: mk.queue.position }
      setQueue(list)
      setQueueIndex(mk.queue.position)
    },
    [notify, toTrack]
  )

  const addAutoplayed = useCallback(async (mk: MusicKitInstance, tracks: PlayableTrack[]) => {
    for (const track of tracks) rememberTrack(knownRef.current, track)
    setAutoplayed((prev) => new Set([...prev, ...tracks.map((track) => track.id)]))
    await mk.playLater({ items: tracks.map(toQueueItem) })
  }, [])

  const isStarting = useCallback(() => startingRef.current, [])
  /** The song on screen can be paused and resumed. If not, it has to be started again */
  const canResume = useCallback((mk: MusicKitInstance) => Boolean(mk.nowPlayingItem) && !brokenRef.current, [])
  const needsNewQueue = useCallback(
    (mk: MusicKitInstance) =>
      shouldStartNewQueueOnAdd({
        hasNowPlayingItem: Boolean(mk.nowPlayingItem),
        queueLength: mk.queue.length,
        broken: brokenRef.current,
        retrying: retryingRef.current,
      }),
    []
  )
  const queueId = useCallback((): object => knownRef.current, [])

  return {
    queue,
    queueIndex,
    current,
    station,
    autoplayed,
    isPlaying,
    loading,
    position,
    duration,
    startFresh,
    resumeOrPause,
    startSongs,
    startStation,
    seekTo,
    addToQueue,
    addAutoplayed,
    isStarting,
    canResume,
    needsNewQueue,
    queueId,
  }
}
