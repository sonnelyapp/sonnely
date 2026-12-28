import assert from "node:assert/strict"
import { it } from "node:test"

import { localDate, monthlyTotals, summarizeListening } from "./summary"
import type { ListeningDay } from "./types"

const days: ListeningDay[] = [
  { date: "2026-01-04", ms: 50, songs: { b: 50 } },
  { date: "2025-12-28", ms: 70, songs: { c: 70 } },
  { date: "2025-12-29", ms: 25, songs: { a: 25 } },
  { date: "2026-01-01", ms: 110, songs: { a: 30 } },
  { date: "2026-01-05", ms: 90, songs: { c: 90 } },
]

it("starts on Monday across December and January and includes Sunday", () => {
  const week = summarizeListening(days, "week", new Date(2026, 0, 4, 23, 59))
  assert.equal(week.total, 345)
  assert.equal(week.since, "2025-12-28")
  assert.equal(week.subtotal, 185)
  assert.deepEqual(week.bars.map(bar => bar.ms), [25, 0, 0, 110, 0, 0, 50])
  assert.deepEqual(week.top, [{ id: "a", ms: 55 }, { id: "b", ms: 50 }])
  assert.equal(summarizeListening(days, "week", new Date(2026, 0, 5)).subtotal, 90)
})

it("handles a leap day and a week across months using local dates", () => {
  const now = new Date(2024, 1, 29)
  const rows = [
    { date: "2024-02-29", ms: 12, songs: {} },
    { date: "2024-03-01", ms: 15, songs: {} },
  ]
  const month = summarizeListening(rows, "month", now)
  assert.equal(month.bars.length, 29)
  assert.equal(month.bars[28].ms, 12)
  assert.equal(month.subtotal, 12)
  assert.deepEqual(month.top, [])
  const week = summarizeListening(rows, "week", now)
  assert.equal(localDate(week.bars[0].date), "2024-02-26")
  assert.deepEqual(week.bars.map(bar => bar.ms), [0, 0, 0, 12, 15, 0, 0])
})

it("keeps twelve months in the recap and leaves an empty period at zero", () => {
  const year = summarizeListening(days, "year", new Date(2025, 11, 31))
  assert.deepEqual(year.bars.map(bar => bar.ms), monthlyTotals(days, 2025))
  assert.deepEqual(monthlyTotals(days, 2026), [250, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  assert.equal(year.bars[11].ms, 95)
  assert.equal(year.subtotal, 95)
  const empty = summarizeListening(days, "month", new Date(2026, 1, 1))
  assert.equal(empty.subtotal, 0)
  assert.equal(empty.bars.length, 28)
  assert.deepEqual(empty.top, [])
})
