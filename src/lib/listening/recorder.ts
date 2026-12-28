import { songToTrack } from "@/lib/apple/convert"
import type { MusicKitInstance, MusicKitMediaItem } from "@/lib/apple/musickit-client"
import type { Station, Track } from "@/lib/types"

import { createBuffer } from "./buffer"
import { notify, subscribe } from "./changes"
import { canRecordListening } from "./config"
import { createListeningMeter } from "./meter"
import { readRecording, type Recording, saveBatch } from "./storage"
import { localDate } from "./summary"
import type { ListeningSong } from "./types"

/** Live radio has no song position to check against, so a longer silence between samples means the computer slept */
const LIVE_GAP_MS = 120_000

/** Live radio position: runs with the clock, and starts over after a gap */
export function createLiveClock() {
  let last: number | null = null
  let start = 0
  return function read(nowMs: number) {
    if (last === null || nowMs - last > LIVE_GAP_MS) start = nowMs
    last = nowMs
    return (nowMs - start) / 1000
  }
}

export function listeningSong(item: MusicKitMediaItem | undefined, current: Track | null, station: Station | null) {
  if (!item?.id || item.type === "radioStation" || station?.isLive || item.id === station?.id) return null
  const track = current && (current.id === item.id || current.libraryId === item.id) ? current : songToTrack(item)
  if (!track?.title || !track.artistName) return null
  const { id, title, artistName, coverUrl, coverHue } = track
  return { id, title, artistName, coverUrl, coverHue }
}

export function recordListening(
  music: MusicKitInstance,
  player: () => { station: Station | null; current: Track | null }
) {
  let active = true
  let recording: Recording | undefined
  let advance = createListeningMeter()
  let lastKey: string | null = null
  let song: ListeningSong | null = null
  let liveTime = createLiveClock()
  const allowed = (date = localDate(new Date())) => canRecordListening(date, location.hostname)

  function configure(next: Recording) {
    if (!buffer.configure(next)) return
    recording = next
    advance = createListeningMeter()
    lastKey = null
    song = null
  }

  const buffer = createBuffer(async (batch, generation) => {
    if (!allowed()) return
    const current = await saveBatch(batch, generation)
    if (current.generation !== generation) configure(current)
    else notify("saved")
  }, allowed)

  function refresh() {
    readRecording().then(next => {
      if (active) configure(next)
    }).catch(() => notify("failed"))
  }

  function flush() {
    void buffer.flush().catch(() => notify("failed"))
  }

  function sample() {
    if (!recording?.enabled) return
    const item = music.nowPlayingItem
    const { station, current } = player()
    const live = station?.isLive || item?.type === "radioStation"
    const playing = music.isPlaying && !music.previewOnly && allowed()
    const id = live ? station?.id ?? item?.id : item?.id ?? station?.id
    const key = playing ? id ?? null : null
    if (lastKey !== key) {
      flush()
      lastKey = key
      song = null
      liveTime = createLiveClock()
    }
    const nowMs = performance.now()
    const songTime = live ? liveTime(nowMs) : music.currentPlaybackTime
    const ms = advance({ key, playing, songTime, nowMs })
    if (ms <= 0) return
    if (!song && !live) song = listeningSong(item, current, station)
    buffer.add(Date.now(), Math.round(ms), song)
  }

  const unsubscribe = subscribe(change => {
    if (typeof change === "object") configure(change)
  })
  function visibility() {
    if (document.hidden) flush()
    else refresh()
  }
  refresh()
  // Ask the browser not to evict months of records when the disk runs low
  void navigator.storage?.persist?.().catch(() => false)
  const interval = window.setInterval(() => {
    if (!recording) refresh()
    flush()
  }, 15_000)
  const events = ["playbackTimeDidChange", "playbackStateDidChange", "nowPlayingItemDidChange"] as const
  for (const event of events) music.addEventListener(event, sample)
  document.addEventListener("visibilitychange", visibility)
  window.addEventListener("pagehide", flush)
  return () => {
    active = false
    unsubscribe()
    window.clearInterval(interval)
    for (const event of events) music.removeEventListener(event, sample)
    document.removeEventListener("visibilitychange", visibility)
    window.removeEventListener("pagehide", flush)
    flush()
  }
}
