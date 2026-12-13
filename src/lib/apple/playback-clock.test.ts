import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { createPlaybackClock } from "./playback-clock"

/** MusicKit 처럼: 곡 시각을 반올림한 정수 초, 오디오 시각은 offset 만큼 앞서요 */
function sample(key: string, songTime: number, offset: number) {
  return { key, mediaTime: songTime + offset, roughTime: Math.round(songTime) }
}

describe("createPlaybackClock", () => {
  it("returns the precise time on the first song (no offset)", () => {
    const read = createPlaybackClock()
    let t = 0
    for (let s = 10; s <= 12; s += 1 / 60) t = read(sample("a", s, 0))
    assert.ok(Math.abs(t - 12) < 0.05, `got ${t}`)
  })

  it("removes the previous song's length after a track change", () => {
    const read = createPlaybackClock()
    for (let s = 0; s < 3; s += 1 / 60) read(sample("a", s, 0))
    let t = 0
    // 두 번째 곡: 오디오는 앞 곡 길이(200.143초)만큼 앞서요
    for (let s = 0; s <= 2.5; s += 1 / 60) t = read(sample("b", s, 200.143))
    assert.ok(Math.abs(t - 2.5) < 0.05, `got ${t}`)
  })

  it("moves smoothly, not in whole seconds, once it has seen a tick", () => {
    const read = createPlaybackClock()
    for (let s = 5; s < 7; s += 1 / 60) read(sample("b", s, 179.027))
    const a = read(sample("b", 7.1, 179.027))
    const b = read(sample("b", 7.2, 179.027))
    assert.ok(Math.abs(b - a - 0.1) < 0.02, `step ${b - a}`)
  })

  it("starts over after a seek inside the same song", () => {
    const read = createPlaybackClock()
    for (let s = 5; s < 8; s += 1 / 60) read(sample("b", s, 179.027))
    let t = 0
    for (let s = 60; s <= 62; s += 1 / 60) t = read(sample("b", s, 50))
    assert.ok(Math.abs(t - 62) < 0.05, `got ${t}`)
  })

  it("falls back to MusicKit time without an audio element", () => {
    const read = createPlaybackClock()
    assert.equal(read({ key: "a", mediaTime: null, roughTime: 42 }), 42)
  })
})
