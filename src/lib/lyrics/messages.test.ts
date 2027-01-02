import assert from "node:assert/strict"
import { test } from "node:test"

import { buildMessages } from "./messages"

const line = (time: number, text: string, more = {}) => ({ time, text, ...more })
const sides = (lines: Parameters<typeof buildMessages>[0]) =>
  buildMessages(lines, 100).map((m) => (m.mine ? "me" : "them")).join(" ")

test("one singer: the side changes after two lines", () => {
  const steady = [0, 2, 4, 6, 8].map((at) => line(at, "작은 등불 하나 켜 두고"))
  assert.equal(sides(steady), "me me them them me")
})

test("a question is answered from the other side, two questions stay together", () => {
  assert.equal(
    sides([line(0, "Is the window open now?"), line(2, "Is the kettle on again?"), line(4, "Both of them, he said")]),
    "me me them"
  )
  assert.equal(sides([line(0, "Is the window open now?"), line(2, "It was open all day long")]), "me them")
})

test("a break between verses changes the side", () => {
  assert.equal(sides([line(0, "하나"), line(3, "", { spacer: true }), line(20, "둘")]), "me them")
})

test("duets keep each singer on one side", () => {
  const duet = ["v1", "v1", "v1", "v2", "v1", "v2"].map((singer, i) => line(i * 2, "노래 한 줄이 여기 있어", { singer }))
  assert.equal(sides(duet), "me me me them me them")
})

test("backing vocals answer and do not change whose turn it is", () => {
  const steady = "작은 등불 하나 켜 두고"
  assert.equal(sides([line(0, steady), line(2, "oh yeah", { background: true }), line(4, steady)]), "me them me")
})

test("lines without text or time give no bubble", () => {
  assert.equal(buildMessages([{ time: 1, text: "", spacer: true }, { time: null, text: "글" }], 60).length, 0)
})
