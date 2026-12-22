import assert from "node:assert/strict"
import { test } from "node:test"

import { activeLineIndex, parseLyrics, splitUnspaced, timeWords } from "./format"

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

test("Japanese lines split into phrases that can wrap, without losing text or time", () => {
  const text = "長い坂道の向こうに見える小さな灯りを目指して「ゆっくり」歩こう。"
  const parts = splitUnspaced(text)
  assert.ok(parts.length > 4)
  assert.equal(parts.join(""), text)
  assert.ok(parts.every((part) => !/^[のにを」。]/.test(part)), JSON.stringify(parts))

  const parsed = parseLyrics(`[00:10.00]${text}\n[00:20.00]次の行`)!
  const words = timeWords(parsed.lines, 0, 60)
  assert.equal(words.map((w) => w.text).join(""), text)
  assert.equal(words[0].start, 10)
  assert.ok(words.slice(1).every((w, i) => w.joined && Math.abs(w.start - words[i].end) < 1e-9))
  assert.ok(words.at(-1)!.end <= 20)
})

test("Korean and English words keep their spaces", () => {
  assert.deepEqual(splitUnspaced("the river"), ["the river"])
  assert.deepEqual(splitUnspaced("愛와 바람"), ["愛와 바람"])
  const parsed = parseLyrics("[00:01.00]창가에 작은 불\n[00:05.00]next")!
  const words = timeWords(parsed.lines, 0, 60)
  assert.deepEqual(words.map((w) => [w.text, w.joined]), [["창가에", undefined], ["작은", undefined], ["불", undefined]])
})

test("Japanese word stamps written without spaces stay joined", () => {
  const parsed = parseLyrics("[00:01.00]<00:01.00>君<00:02.00>の<00:03.00>声 <00:04.00>風")!
  const words = timeWords(parsed.lines, 0, 60)
  assert.deepEqual(words.map((w) => [w.text, w.start, w.joined ?? false]), [["君", 1, false], ["の", 2, true], ["声", 3, true], ["風", 4, false]])
})
