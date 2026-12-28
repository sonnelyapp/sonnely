import assert from "node:assert/strict"
import { test } from "node:test"

import { mosaicSide, songInCell } from "./cover-mosaic"

test("100 songs fill the square exactly once", () => {
  assert.equal(mosaicSide(100), 10)
  assert.deepEqual(
    Array.from({ length: 100 }, (_, cell) => songInCell(cell, 100, 10)),
    Array.from({ length: 100 }, (_, i) => i)
  )
})

test("fewer songs still fill every cell and all appear", () => {
  for (const count of [1, 2, 3, 7, 10, 37, 99, 130]) {
    const side = mosaicSide(count)
    const cells = Array.from({ length: side * side }, (_, cell) => songInCell(cell, count, side))
    assert.ok(cells.every((song) => song >= 0 && song < count))
    assert.equal(new Set(cells).size, count)
    assert.deepEqual(cells.slice(0, count), Array.from({ length: count }, (_, i) => i))
  }
})

test("a short list does not turn into stripes", () => {
  const column = Array.from({ length: 10 }, (_, row) => songInCell(row * 10, 10, 10))
  assert.ok(new Set(column).size > 5)
})
