import assert from "node:assert/strict"
import { test } from "node:test"

import type { Track } from "@/lib/types"
import { isActiveTrackRow } from "./is-active-track-row"

const a: Track = { id: "a", title: "A", artistName: "Artist", durationSec: 60, coverHue: 0, explicit: false }
const b = { ...a, id: "b" }
const queue = [a, b, a]
const playing = { current: a, queue, queueIndex: 2, shuffle: false }

test("only the current occurrence is active in a queue with duplicates", () => {
  assert.equal(isActiveTrackRow(a, queue, 0, playing), false)
  assert.equal(isActiveTrackRow(a, queue, 2, playing), true)
  assert.equal(isActiveTrackRow(b, queue, 1, playing), false)
  assert.equal(isActiveTrackRow(a, queue, 2, { ...playing, current: null }), false)
})

test("shuffle and rows without positions match by song", () => {
  const shuffled = { ...playing, shuffle: true }
  assert.equal(isActiveTrackRow(a, queue, 0, shuffled), true)
  assert.equal(isActiveTrackRow(b, queue, 1, shuffled), false)
  assert.equal(isActiveTrackRow(a, queue, undefined, playing), true)
})

test("a different queue length or a stale playing index falls back to song identity", () => {
  assert.equal(isActiveTrackRow(a, queue, 0, { ...playing, queue: [b, a], queueIndex: 1 }), true)
  assert.equal(isActiveTrackRow(a, queue, 0, { ...playing, queueIndex: 1 }), true)
  assert.equal(isActiveTrackRow(a, queue, 0, { ...playing, queueIndex: 3 }), true)
})

test("a unique song stays active at a different position in another list", () => {
  assert.equal(isActiveTrackRow(a, [a, b, b], 0, playing), true)
})

test("a song listed twice stays active while another list of the same length plays it", () => {
  const other = { ...playing, queue: [b, a, b], queueIndex: 1 }
  assert.equal(isActiveTrackRow(a, queue, 0, other), true)
  assert.equal(isActiveTrackRow(a, queue, 2, other), true)
})
