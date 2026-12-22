import assert from "node:assert/strict"
import { test } from "node:test"

import { activeLineIndex, parseLyrics } from "./format"

test("a blank line between timed lines keeps the lyrics synced", () => {
  const lyrics = parseLyrics("[00:01.00]Hello\n[00:03.00]Again\n\n[00:20.00]World\n[00:22.00]End")
  assert.ok(lyrics)
  assert.equal(lyrics.synced, true)
  assert.deepEqual(lyrics.lines, [
    { time: 1, text: "Hello" },
    { time: 3, text: "Again" },
    { time: 20, text: "", spacer: true },
    { time: 20, text: "World" },
    { time: 22, text: "End" },
  ])
  assert.equal(activeLineIndex(lyrics.lines, 10), 1)
  assert.equal(activeLineIndex(lyrics.lines, 21), 3)
  assert.equal(activeLineIndex(lyrics.lines, 23), 4)
})

test("LRC metadata tags are hidden and do not disable synced timing", () => {
  const lyrics = parseLyrics("[ti:Song]\n[ar:Artist]\n[al:Album]\n[offset:+500]\n[by:Editor]\n[00:01.00]Hello\n[00:05.00]World")
  assert.ok(lyrics)
  assert.equal(lyrics.synced, true)
  assert.deepEqual(lyrics.lines, [
    { time: 1, text: "Hello" },
    { time: 5, text: "World" },
  ])
})

test("a line with several timestamps appears at each of those times", () => {
  const lyrics = parseLyrics(
    "[00:10.00][01:10.00]Chorus line\n[00:20.00]Verse\n[01:20.00][01:30.00]\n[01:40.00]End"
  )
  assert.ok(lyrics)
  assert.equal(lyrics.synced, true)
  assert.deepEqual(
    lyrics.lines.map((l) => [l.time, l.text, !!l.spacer]),
    [
      [10, "Chorus line", false],
      [20, "Verse", false],
      [70, "Chorus line", false],
      [90, "", true],
      [100, "End", false],
    ]
  )
})

test("out-of-order LRC timestamps are put in time order", () => {
  const lyrics = parseLyrics("[00:20.00]Later\n[00:10.00]Earlier\n[00:30.00]Last\n[00:10.00][01:10.00]Chorus")
  assert.ok(lyrics)
  assert.deepEqual(
    lyrics.lines.map((l) => [l.time, l.text]),
    [
      [10, "Earlier"],
      [10, "Chorus"],
      [20, "Later"],
      [30, "Last"],
      [70, "Chorus"],
    ]
  )
  assert.equal(activeLineIndex(lyrics.lines, 12), 1)
  assert.equal(activeLineIndex(lyrics.lines, 21), 2)
  assert.equal(activeLineIndex(lyrics.lines, 71), 4)
})

test("blank lines in untimed lyrics stay as plain verse breaks", () => {
  const lyrics = parseLyrics("Hello\n\nWorld")
  assert.ok(lyrics)
  assert.equal(lyrics.synced, false)
  assert.deepEqual(lyrics.lines, [
    { time: null, text: "Hello", background: undefined },
    { time: null, text: "", spacer: true },
    { time: null, text: "World", background: undefined },
  ])
})
