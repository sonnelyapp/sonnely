import assert from "node:assert/strict"
import { test } from "node:test"

import { buildPhrases, phraseIndexAt } from "./phrases"

const line = (time: number, text: string) => ({ time, text })

test("a short line stays in one phrase", () => {
  const phrases = buildPhrases([line(1, "창가에 불"), line(5, "끝")], 60)
  assert.deepEqual(phrases.map((p) => p.words.map((w) => w.text).join(" ")), ["창가에 불", "끝"])
})

test("a long line is split evenly and keeps every word in order", () => {
  const text = "one little lamp beside the quiet window keeps the evening warm"
  const phrases = buildPhrases([line(0, text)], 60)
  assert.ok(phrases.length > 1)
  assert.equal(phrases.flatMap((p) => p.words.map((w) => w.text)).join(" "), text)
  assert.ok(phrases.every((p) => p.words.length > 1))
  assert.ok(phrases.every((p, i) => i === 0 || p.start >= phrases[i - 1].end - 1e-9))
})

test("spacers and empty lines give no phrase", () => {
  assert.equal(buildPhrases([{ time: 1, text: "", spacer: true }, { time: null, text: "글" }], 60).length, 0)
})

test("finds the phrase for a time", () => {
  const phrases = buildPhrases([line(2, "하나"), line(6, "둘"), line(10, "셋")], 60)
  assert.deepEqual([0, 2, 5.9, 6, 30].map((t) => phraseIndexAt(phrases, t)), [-1, 0, 0, 1, 2])
})
