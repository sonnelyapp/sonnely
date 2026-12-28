import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { createListeningMeter } from "./meter"

/** Plays from songTime `from` to `to`, sampled every stepMs, and returns the listened milliseconds */
function run(
  advance: ReturnType<typeof createListeningMeter>,
  { key = "a", from, to, startMs, stepMs = 250 }: { key?: string; from: number; to: number; startMs: number; stepMs?: number }
) {
  let total = 0
  for (let ms = 0; ms <= (to - from) * 1000; ms += stepMs) {
    total += advance({ key, playing: true, songTime: Math.round(from + ms / 1000), nowMs: startMs + ms })
  }
  return total
}

const near = (actual: number, expected: number, within = 1_000) =>
  assert.ok(Math.abs(actual - expected) <= within, `got ${actual}, expected about ${expected}`)

describe("createListeningMeter", () => {
  it("adds up normal playback from rounded positions", () => {
    near(run(createListeningMeter(), { from: 0, to: 200, startMs: 0 }), 200_000)
  })

  it("adds up the same when the window is hidden and samples are rare", () => {
    near(run(createListeningMeter(), { from: 0, to: 180, startMs: 0, stepMs: 60_000 }), 180_000)
  })

  it("does not count a jump forward or back", () => {
    const advance = createListeningMeter()
    let total = run(advance, { from: 0, to: 10, startMs: 0 })
    total += run(advance, { from: 150, to: 160, startMs: 10_250 })
    total += run(advance, { from: 5, to: 15, startMs: 20_500 })
    near(total, 30_000, 1_500)
  })

  it("does not count pauses, stalls or a sleeping computer", () => {
    const advance = createListeningMeter()
    let total = run(advance, { from: 0, to: 10, startMs: 0 })
    total += advance({ key: "a", playing: false, songTime: 10, nowMs: 11_000 })
    total += advance({ key: "a", playing: true, songTime: 10, nowMs: 600_000 })
    total += advance({ key: "a", playing: true, songTime: 11, nowMs: 9_000_000 })
    near(total, 11_000)
  })

  it("carries on across songs and a repeated song", () => {
    const advance = createListeningMeter()
    let total = run(advance, { key: "a", from: 0, to: 100, startMs: 0 })
    total += run(advance, { key: "b", from: 0, to: 100, startMs: 100_250 })
    total += run(advance, { key: "b", from: 0, to: 100, startMs: 200_500 })
    near(total, 300_000, 2_000)
  })

  it("ignores broken positions and nothing playing", () => {
    const advance = createListeningMeter()
    assert.equal(advance({ key: "a", playing: true, songTime: NaN, nowMs: 0 }), 0)
    assert.equal(advance({ key: null, playing: true, songTime: 5, nowMs: 10 }), 0)
  })
})
