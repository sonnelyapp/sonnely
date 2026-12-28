import assert from "node:assert/strict"
import { describe, it } from "node:test"

import type { RecapYear } from "./recap"
import { busiestYears, fitColumns, labeledYears } from "./year-columns"

const AREA = { width: 90, height: 47.2, gap: 0.9, under: { width: 37, height: 14 } }
const years = (first: number, counts: number[]): RecapYear[] =>
  counts.map((count, i) => ({ year: first + i, songs: Array.from({ length: count }, (_, s) => s), andEarlier: false }))
const MOCK = [1, 1, 0, 1, 1, 0, 1, 1, 0, 0, 0, 3, 8, 2, 3, 8, 12, 4, 12, 7, 16, 19]

describe("fitColumns", () => {
  it("stacks single tiles like the mock", () => {
    const fit = fitColumns(MOCK, AREA)
    assert.equal(fit.perRow, 1)
    assert.equal(fit.rows, 19)
    assert.ok(Math.abs(fit.pitch - 2.48) < 0.01)
  })

  it("never overflows the area or the heading", () => {
    const cases = [MOCK, [100], [50, 50], [33, 33, 34], [90, 1, 0, 9], Array(22).fill(5), [...Array(21).fill(0), 100]]
    for (const counts of cases) {
      const { pitch, perRow } = fitColumns(counts, AREA)
      assert.ok(pitch > 0)
      const step = counts.length > 1 ? (AREA.width - pitch * perRow) / (counts.length - 1) : AREA.width
      assert.ok(step >= pitch * perRow, `columns touch: ${counts}`)
      counts.forEach((count, i) => {
        const limit = counts.length > 1 && i * step < AREA.under.width - pitch * perRow ? AREA.under.height : AREA.height
        assert.ok(Math.ceil(count / perRow) * pitch <= limit + 1e-9, `too tall: ${counts}`)
      })
    }
  })
})

describe("labeledYears", () => {
  it("labels the ends and round years that have room", () => {
    assert.deepEqual([...labeledYears(years(2005, MOCK))], [2005, 2010, 2015, 2020, 2026])
  })

  it("labels every year when there are few", () => {
    assert.deepEqual([...labeledYears(years(2024, [1, 2, 3]))], [2024, 2025, 2026])
  })
})

describe("busiestYears", () => {
  it("finds the two biggest counts and prefers later years", () => {
    assert.deepEqual(busiestYears(years(2005, MOCK)), { first: 2026, second: 2025 })
    assert.deepEqual(busiestYears(years(2020, [4, 4, 2, 2])), { first: 2021, second: 2023 })
    assert.deepEqual(busiestYears(years(2026, [7])), { first: 2026, second: null })
  })
})
