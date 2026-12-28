/**
 * Turns playback progress into listened time.
 *
 * MusicKit reports the song position as rounded seconds, and a hidden window reports it rarely. So this counts how far
 * the song moved, not how often it was called, and checks that against the clock so that seeking is not listening.
 */

export type MeterSample = {
  /** Identifies what is playing. Null when nothing is */
  key: string | null
  /** False while paused or buffering before the first sound */
  playing: boolean
  /** Song position in seconds, rounded is fine */
  songTime: number
  /** A clock that never jumps back, such as performance.now() */
  nowMs: number
}

/** Rounded positions can run this far ahead of the clock without a seek */
const ROUNDING_SLACK_MS = 1_000

export function createListeningMeter() {
  let last: { key: string; songTime: number; nowMs: number } | null = null

  /** Milliseconds listened to sample.key since the previous call */
  return function advance({ key, playing, songTime, nowMs }: MeterSample): number {
    if (!playing || key === null || !Number.isFinite(songTime)) {
      last = null
      return 0
    }
    const previous = last
    if (!previous) {
      last = { key, songTime, nowMs }
      return 0
    }
    // The next song starts from 0 right where the previous one ended
    const from = previous.key === key ? previous.songTime : 0
    const movedMs = (songTime - from) * 1000
    // Keep the old sample while the rounded position stands still, so the clock keeps adding up
    if (movedMs === 0 && previous.key === key) return 0
    last = { key, songTime, nowMs }
    if (movedMs <= 0) return 0
    const elapsedMs = Math.max(0, nowMs - previous.nowMs)
    return movedMs > elapsedMs + ROUNDING_SLACK_MS ? elapsedMs : movedMs
  }
}
