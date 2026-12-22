import assert from "node:assert/strict"
import { test } from "node:test"

import type { Track } from "../types"
import { allRowsSelected, selectAllRows, selectedTracks, toggleRow } from "./track-selection"

const track = (id: string, playable = true): Track => ({
  id,
  title: id,
  artistName: "artist",
  durationSec: 30,
  coverHue: 0,
  explicit: false,
  playParams: playable ? { id, kind: "song" } : undefined,
})

// "a" appears twice, "x" can't be played
const rows = [track("a"), track("b"), track("x", false), track("a"), track("c")].map((t, key) => ({ key, track: t }))
const ids = (tracks: Track[]) => tracks.map((t) => t.id)

test("toggleRow adds and removes one row without changing the input", () => {
  const empty = new Set<number>()
  const one = toggleRow(empty, 3)
  assert.deepEqual([...one], [3])
  assert.deepEqual([...toggleRow(one, 3)], [])
  assert.equal(empty.size, 0)
  assert.deepEqual([...one], [3])
})

test("two rows of the same song are selected separately", () => {
  const selected = toggleRow(new Set(), 3)
  assert.equal(selected.has(0), false)
  assert.deepEqual(ids(selectedTracks(rows, selected)), ["a"])
  assert.deepEqual(ids(selectedTracks(rows, toggleRow(selected, 0))), ["a", "a"])
})

test("selectedTracks follows list order, not the order of checking", () => {
  const selected = [4, 0, 1].reduce((s, key) => toggleRow(s, key), new Set<number>())
  assert.deepEqual(ids(selectedTracks(rows, selected)), ["a", "b", "c"])
})

test("unplayable rows are left out", () => {
  assert.deepEqual([...selectAllRows(rows)], [0, 1, 3, 4])
  assert.deepEqual(ids(selectedTracks(rows, new Set([2, 4]))), ["c"])
})

test("allRowsSelected is true once every playable row is selected", () => {
  const all = selectAllRows(rows)
  assert.equal(allRowsSelected(rows, all), true)
  assert.equal(allRowsSelected(rows, toggleRow(all, 1)), false)
  assert.equal(allRowsSelected(rows, new Set()), false)
})

test("a list with nothing playable is never all selected", () => {
  const unplayable = [{ key: 0, track: track("x", false) }]
  assert.equal(allRowsSelected(unplayable, new Set()), false)
  assert.equal(selectAllRows(unplayable).size, 0)
})
