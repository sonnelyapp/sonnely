import assert from "node:assert/strict"
import { test } from "node:test"

import { buildMessages } from "./messages"

const line = (time: number, text: string, more = {}) => ({ time, text, ...more })
const sides = (lines: Parameters<typeof buildMessages>[0]) =>
  buildMessages(lines, 100).map((m) => (m.mine ? "me" : "them")).join(" ")
const MIDDLE = "작은 등불 하나 켜 두고"

test("one singer: short lines go three in a row, longer ones two", () => {
  assert.equal(sides([0, 1, 2, 3, 4].map((at) => line(at, "작은 등불"))), "me me me them them")
  assert.equal(sides([0, 2, 4, 6, 8].map((at) => line(at, MIDDLE))), "me me them them me")
})

test("a very long line stands alone", () => {
  const long = "the little lamp beside the quiet window keeps the whole evening warm and bright for us"
  assert.equal(sides([line(0, long), line(5, long)]), "me them")
})

test("a question is answered from the other side, two questions stay together", () => {
  assert.equal(
    sides([line(0, "Is the window open?"), line(2, "Is the kettle on?"), line(4, "Both of them, he said")]),
    "me me them"
  )
  assert.equal(sides([line(0, "Is the window open now?"), line(2, "It was open all day long")]), "me them")
})

test("a break between verses changes the side", () => {
  assert.equal(sides([line(0, "하나"), line(3, "", { spacer: true }), line(20, "둘")]), "me them")
})

test("short parts of a duet keep each singer on one side", () => {
  const duet = ["v1", "v1", "v1", "v2", "v2", "v1", "v2"].map((singer, i) => line(i * 2, MIDDLE, { singer }))
  assert.equal(sides(duet), "me me me them them me them")
})

test("a long part of one singer in a duet still uses both sides", () => {
  const duet = ["v2", ...Array<string>(12).fill("v1"), "v2"].map((singer, i) => line(i * 2, MIDDLE, { singer }))
  const list = buildMessages(duet, 100).map((m) => m.mine)
  let longest = 0
  for (let i = 0, run = 0; i < list.length; i++) {
    run = list[i] === list[i - 1] ? run + 1 : 1
    longest = Math.max(longest, run)
  }
  assert.ok(longest <= 3)
  const right = list.filter(Boolean).length
  assert.ok(right >= 5 && right <= 9)
  assert.notEqual(list[13], list[12])
})

test("backing vocals answer and do not change whose turn it is", () => {
  assert.equal(sides([line(0, MIDDLE), line(2, "oh yeah", { background: true }), line(4, MIDDLE)]), "me them me")
})

test("lines without text or time give no bubble", () => {
  assert.equal(buildMessages([{ time: 1, text: "", spacer: true }, { time: null, text: "글" }], 60).length, 0)
})
