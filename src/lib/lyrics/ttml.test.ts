import assert from "node:assert/strict"
import { test } from "node:test"

import { parseTtml, ttmlSeconds } from "./ttml"

const wrap = (timing: string, body: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><tt xmlns="http://www.w3.org/ns/ttml" xmlns:itunes="http://music.apple.com/lyric-ttml-internal" xmlns:ttm="http://www.w3.org/ns/ttml#metadata" itunes:timing="${timing}"><head><metadata><iTunesMetadata><songwriters><songwriter>누구</songwriter></songwriters></iTunesMetadata></metadata></head><body dur="3:00.000">${body}</body></tt>`

test("ttmlSeconds reads Apple time formats", () => {
  assert.equal(ttmlSeconds("12.5"), 12.5)
  assert.equal(ttmlSeconds("1:02.250"), 62.25)
  assert.equal(ttmlSeconds("1:00:01.5"), 3601.5)
  assert.equal(ttmlSeconds("3.2s"), 3.2)
  assert.equal(ttmlSeconds("abc"), null)
  assert.equal(ttmlSeconds(undefined), null)
})

test("word timing: words keep their own start, syllables merge into one word", () => {
  const lyrics = parseTtml(
    wrap(
      "Word",
      `<div begin="10.0" end="20.0"><p begin="10.0" end="14.0"><span begin="10.0" end="10.5">새빨간</span> <span begin="10.5" end="11.0">니</span> <span begin="11.0" end="11.4">beau</span><span begin="11.4" end="12.0">tiful</span></p></div>`
    )
  )
  assert.ok(lyrics)
  assert.equal(lyrics.synced, true)
  assert.deepEqual(lyrics.lines, [
    {
      time: 10,
      text: "새빨간 니 beautiful",
      stamps: [
        { time: 10, text: "새빨간" },
        { time: 10.5, text: "니" },
        { time: 11, text: "beautiful" },
      ],
    },
  ])
})

test("background vocals become a small line right after", () => {
  const lyrics = parseTtml(
    wrap(
      "Word",
      `<div><p begin="5" end="8"><span begin="5" end="6">Hello</span> <span ttm:role="x-bg"><span begin="6.5" end="7">(oh</span> <span begin="7" end="7.5">yeah)</span></span></p></div>`
    )
  )
  assert.ok(lyrics)
  assert.deepEqual(lyrics.lines, [
    { time: 5, text: "Hello", stamps: [{ time: 5, text: "Hello" }] },
    {
      time: 6.5,
      text: "oh yeah",
      background: true,
      stamps: [
        { time: 6.5, text: "oh" },
        { time: 7, text: "yeah" },
      ],
    },
  ])
})

test("line timing, entities, and a long gap becomes an interlude spacer", () => {
  const lyrics = parseTtml(
    wrap(
      "Line",
      `<div><p begin="1.0" end="3.0">Rock &amp; roll</p><p begin="3.2" end="5.0">I&apos;m here</p></div><div><p begin="20.0" end="22.0">Back</p></div>`
    )
  )
  assert.ok(lyrics)
  assert.deepEqual(lyrics.lines, [
    { time: 1, text: "Rock & roll" },
    { time: 3.2, text: "I'm here" },
    { time: 5, text: "", spacer: true },
    { time: 20, text: "Back" },
  ])
})

test("short gaps between verses do not add a spacer", () => {
  const lyrics = parseTtml(
    wrap("Line", `<div><p begin="1" end="3">A</p></div><div><p begin="4" end="6">B</p></div>`)
  )
  assert.deepEqual(
    lyrics?.lines.map((l) => l.text),
    ["A", "B"]
  )
})

test("untimed lyrics stay plain text with verse breaks", () => {
  const lyrics = parseTtml(wrap("None", `<div><p>첫 줄</p><p>둘째 줄</p></div><div><p>셋째 줄</p></div>`))
  assert.ok(lyrics)
  assert.equal(lyrics.synced, false)
  assert.deepEqual(lyrics.lines, [
    { time: null, text: "첫 줄", background: undefined },
    { time: null, text: "둘째 줄", background: undefined },
    { time: null, text: "", spacer: true },
    { time: null, text: "셋째 줄", background: undefined },
  ])
})

test("metadata in head is ignored and empty input gives null", () => {
  assert.equal(parseTtml(wrap("Line", "")), null)
  assert.equal(parseTtml(""), null)
  assert.equal(parseTtml(null), null)
})

test("a realistic Apple file: translations in head, agents, song parts, leading silence", () => {
  const ttml = `<tt xmlns="http://www.w3.org/ns/ttml" xmlns:itunes="http://music.apple.com/lyric-ttml-internal" xmlns:ttm="http://www.w3.org/ns/ttml#metadata" itunes:timing="Word" xml:lang="ko"><head><metadata><ttm:agent type="person" xml:id="v1"/><ttm:agent type="person" xml:id="v2"/><iTunesMetadata xmlns="http://music.apple.com/lyric-ttml-internal" leadingSilence="0.640"><translations><translation type="replacement" xml:lang="en"><text for="L1">Translated line</text></translation></translations><songwriters><songwriter>A</songwriter></songwriters></iTunesMetadata></metadata></head><body dur="2:51.343"><div begin="0.640" end="9.000" itunes:songPart="Verse"><p begin="0.640" end="3.452" itunes:key="L1" ttm:agent="v1"><span begin="0.640" end="0.985">사랑해</span> <span begin="0.985" end="1:01.212">you</span></p><p begin="4.000" end="9.000" itunes:key="L2" ttm:agent="v2"><span begin="4.000" end="5.000">둘째</span></p></div><div begin="20.0" end="25.0" itunes:songPart="Chorus"><p begin="20.000" end="25.000" itunes:key="L3" ttm:agent="v1"><span begin="20.000" end="22.000">후렴</span></p></div></body></tt>`
  const lyrics = parseTtml(ttml)
  assert.ok(lyrics)
  assert.equal(lyrics.synced, true)
  assert.deepEqual(
    lyrics.lines.map((l) => [l.time, l.text, !!l.spacer]),
    [
      [0.64, "사랑해 you", false],
      [4, "둘째", false],
      [9, "", true],
      [20, "후렴", false],
    ]
  )
})

test("lines keep their singer only when there is more than one", () => {
  const p = (at: number, agent: string) => `<p begin="${at}" end="${at + 1}" ttm:agent="${agent}">줄</p>`
  const singers = (body: string) => parseTtml(body)?.lines.map((l) => l.singer)
  assert.deepEqual(singers(wrap("Line", `<div>${p(1, "v1")}${p(3, "v2")}${p(5, "v1")}</div>`)), ["v1", "v2", "v1"])
  assert.deepEqual(singers(wrap("Line", `<div>${p(1, "v1")}${p(3, "v1")}</div>`)), [undefined, undefined])
  const together = wrap("Line", `<div>${p(1, "v1")}${p(3, "v2")}${p(5, "v1000")}</div>`).replace(
    "<metadata>",
    `<metadata><ttm:agent type="group" xml:id="v1000"/>`
  )
  assert.deepEqual(singers(together), ["v1", "v2", undefined])
})

test("invalid numeric character references stay as text instead of throwing", () => {
  const lyrics = parseTtml(
    wrap("Line", `<div><p begin="1" end="2">&#9999999999; &#x110000; &#xD800; &#65;</p></div>`)
  )
  assert.deepEqual(lyrics?.lines, [{ time: 1, text: "&#9999999999; &#x110000; &#xD800; A" }])
})

test("single-quoted attributes are read too", () => {
  const lyrics = parseTtml(wrap("Line", `<div><p begin='2.5' end='4'>Hi</p></div>`))
  assert.deepEqual(lyrics?.lines, [{ time: 2.5, text: "Hi" }])
})

test("out-of-order TTML lines are put in time order", () => {
  const lyrics = parseTtml(
    wrap("Line", `<div><p begin="20" end="22">Later</p><p begin="10" end="12">Earlier</p><p begin="30" end="32">Last</p></div>`)
  )
  assert.ok(lyrics)
  assert.deepEqual(
    lyrics.lines.map((l) => [l.time, l.text]),
    [
      [10, "Earlier"],
      [12, ""],
      [20, "Later"],
      [30, "Last"],
    ]
  )
})

test("a chorus line never starts after the next line (times stay in order)", () => {
  const lyrics = parseTtml(
    wrap(
      "Word",
      `<div><p begin="1" end="6"><span begin="1" end="2">A</span> <span ttm:role="x-bg"><span begin="5" end="6">(b)</span></span></p><p begin="4" end="7"><span begin="4" end="5">C</span></p></div>`
    )
  )
  assert.deepEqual(
    lyrics?.lines.map((l) => [l.time, l.text]),
    [
      [1, "A"],
      [4, "b"],
      [4, "C"],
    ]
  )
})
