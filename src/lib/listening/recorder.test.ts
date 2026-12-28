import assert from "node:assert/strict"
import { it } from "node:test"

import { createListeningMeter } from "./meter"
import { createLiveClock } from "./recorder"

it("counts live radio by the clock but not the time the computer slept", () => {
  const liveTime = createLiveClock()
  const advance = createListeningMeter()
  let total = 0
  const sample = (nowMs: number) => {
    total += advance({ key: "radio", playing: true, songTime: liveTime(nowMs), nowMs })
  }
  for (let ms = 0; ms <= 60_000; ms += 1_000) sample(ms)
  const woke = 60_000 + 8 * 3_600_000
  for (let ms = 0; ms <= 30_000; ms += 1_000) sample(woke + ms)
  assert.ok(Math.abs(total - 90_000) < 1_000, `got ${total}`)
})
