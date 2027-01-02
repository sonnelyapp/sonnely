import assert from "node:assert/strict"
import { test } from "node:test"

import { onsetEnvelope, tempoFromEnvelope } from "./tempo"

/** bpm 빠르기로 짧게 "툭" 치는 소리를 만든 가짜 음원 */
function clicks(bpm: number, seconds: number, rate = 8000): Float32Array {
  const out = new Float32Array(seconds * rate)
  const every = (60 / bpm) * rate
  for (let beat = 0; beat * every < out.length; beat++) {
    const at = Math.round(beat * every)
    for (let i = 0; i < 400 && at + i < out.length; i++) out[at + i] = Math.sin(i * 0.3) * Math.exp(-i / 80)
  }
  return out
}

for (const bpm of [92, 120, 140]) {
  test(`finds ${bpm} BPM from clicks`, () => {
    const found = tempoFromEnvelope(onsetEnvelope(clicks(bpm, 20), 8000))
    assert.ok(found !== null)
    assert.ok(Math.abs(found - bpm) < 2.5, `got ${found}`)
  })
}

test("too short gives no tempo", () => {
  assert.equal(tempoFromEnvelope(onsetEnvelope(clicks(120, 2), 8000)), null)
})
