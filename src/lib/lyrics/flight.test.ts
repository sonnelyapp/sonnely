import assert from "node:assert/strict"
import { test } from "node:test"

import { buildFlight, cameraAt, placeOf } from "./flight"
import type { Phrase } from "./phrases"

const phrase = (start: number, end: number): Phrase => ({
  words: [
    { text: "작은", start, end: (start + end) / 2, joined: false },
    { text: "등불", start: (start + end) / 2, end, joined: false },
  ],
  start,
  end,
  width: 4,
})
const song = [phrase(5, 7), phrase(7, 9), phrase(9.2, 9.6), phrase(9.6, 9.9), phrase(9.9, 12), phrase(30, 32)]
const flight = buildFlight(song)

test("the camera is at a phrase while it is sung", () => {
  for (const [i, t] of [[0, 6], [1, 8], [4, 11], [5, 31]]) {
    const camera = cameraAt(flight, t)
    assert.ok(Math.abs(camera.depth - i) <= 0.15, `phrase ${i}: ${camera.depth}`)
    assert.ok(Math.abs(camera.x - placeOf(flight, i).x) < 0.01)
    assert.ok(Math.abs(camera.y - placeOf(flight, i).y) < 0.01)
  }
})

test("it always flies forward and never jumps", () => {
  let before = cameraAt(flight, -5)
  for (let t = -5; t < 45; t += 1 / 60) {
    const camera = cameraAt(flight, t)
    assert.ok(camera.depth >= before.depth, `backward at ${t}`)
    assert.ok(camera.depth - before.depth < 0.12, `jump at ${t}`)
    assert.ok(Math.hypot(camera.x - before.x, camera.y - before.y) < 0.2, `sideways jump at ${t}`)
    before = camera
  }
})

test("it floats between two phrases in a long rest", () => {
  for (const t of [15, 20, 28]) {
    const { depth } = cameraAt(flight, t)
    assert.ok(depth > 4.4 && depth < 4.6, `${depth} at ${t}`)
  }
})

test("phrases that start together do not break it", () => {
  const same = buildFlight([phrase(1, 2), phrase(1, 2), phrase(1, 2)])
  for (let t = 0; t < 5; t += 0.1) assert.ok(Number.isFinite(cameraAt(same, t).depth))
})
