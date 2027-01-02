import { type Phrase, phraseIndexAt } from "./phrases"

/** Where a phrase floats, in screen widths and heights, and its tilt in degrees */
export type Place = { x: number; y: number; tilt: number }
/** Phrase n floats at depth n. Speed is in phrases per second */
type Key = { start: number; depth: number; speed: number }
export type Flight = { keys: Key[]; places: Place[] }

/** The camera creeps from this far in front of a phrase to this far behind it while it is sung */
const HOLD = 0.14
/** The camera needs this long from one phrase to the next, or less when the singer does not wait */
const TRAVEL_SEC = 0.75
const APPROACH_SEC = 1.3
/** After a longer rest than this the camera floats between two phrases */
const REST_SEC = 3
const DRIFT = 0.04

/** In degrees. The flight never turns back, so the next two phrases stay clear of the one in focus */
const TURNS = [-50, 70, 65, -80, 75, -70, -75, 80, 68, -72, -64]
const TILTS = [-3, 2.5, -1.5, 4, 0, -4, 2]
/** From one phrase to the next, in screen widths and heights */
const STEP = { x: 1.15, y: 0.95 }

export const ease = (x: number) => {
  const part = Math.min(1, Math.max(0, x))
  return part * part * (3 - 2 * part)
}

export function buildFlight(phrases: Phrase[]): Flight {
  const keys: Key[] = []
  const add = (start: number, depth: number) => {
    const before = keys[keys.length - 1]
    keys.push({ start: before ? Math.max(start, before.start + 0.05) : start, depth, speed: DRIFT })
  }
  phrases.forEach((phrase, i) => {
    if (i === 0) add(phrase.start - APPROACH_SEC, -0.8)
    const left = keys[keys.length - 1].start
    add(Math.max(phrase.start + 0.08, Math.min(left + 0.4, phrase.start + 0.3)), i - HOLD)

    const nextStart = phrases[i + 1]?.start ?? Infinity
    const lastWord = phrase.words[phrase.words.length - 1].start
    const leave = Math.max(lastWord + 0.25, Math.min(phrase.end + 0.8, nextStart - TRAVEL_SEC))
    add(Math.min(leave, nextStart + 0.05), i + HOLD)
    if (nextStart - leave > REST_SEC) {
      add(leave + 1.2, i + 0.45)
      if (nextStart < Infinity) add(nextStart - APPROACH_SEC, i + 0.5)
    }
  })

  // The harmonic mean keeps the curve smooth and never lets the camera fly backward
  const speedAfter = (k: number) => (keys[k + 1].depth - keys[k].depth) / (keys[k + 1].start - keys[k].start)
  for (let k = 1; k < keys.length - 1; k++) {
    const before = speedAfter(k - 1)
    const after = speedAfter(k)
    keys[k].speed = (2 * before * after) / (before + after)
  }

  const places: Place[] = [{ x: 0, y: 0, tilt: 0 }]
  let heading = 0
  for (let i = 0; i <= phrases.length; i++) {
    heading += (TURNS[i % TURNS.length] * Math.PI) / 180
    places.push({
      x: places[i].x + Math.cos(heading) * STEP.x,
      y: places[i].y + Math.sin(heading) * STEP.y,
      tilt: TILTS[i % TILTS.length],
    })
  }
  return { keys, places }
}

/** The first and last place are before the first phrase and after the last one */
export const placeOf = ({ places }: Flight, phrase: number): Place =>
  places[Math.min(places.length - 1, Math.max(0, phrase + 1))]

function depthAt(keys: Key[], t: number): number {
  const k = phraseIndexAt(keys, t)
  const from = keys[Math.max(0, k)]
  const to = keys[k + 1]
  if (k < 0 || !to) return from.depth + (t - from.start) * DRIFT
  const span = to.start - from.start
  const x = (t - from.start) / span
  return (
    from.depth * (1 + 2 * x) * (1 - x) ** 2 +
    from.speed * span * x * (1 - x) ** 2 +
    to.depth * x ** 2 * (3 - 2 * x) +
    to.speed * span * x ** 2 * (x - 1)
  )
}

/** Where the camera is. It turns to the next phrase only on the way between two */
export function cameraAt(flight: Flight, t: number): Place & { depth: number } {
  const depth = depthAt(flight.keys, t)
  const passed = Math.floor(depth)
  const way = ease((depth - passed - HOLD) / (1 - 2 * HOLD))
  const from = placeOf(flight, passed)
  const to = placeOf(flight, passed + 1)
  const between = (a: number, b: number) => a + (b - a) * way
  return { depth, x: between(from.x, to.x), y: between(from.y, to.y), tilt: between(from.tilt, to.tilt) }
}
