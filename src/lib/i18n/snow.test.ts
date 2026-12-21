import assert from "node:assert/strict"
import { test } from "node:test"

import { isWinter } from "../../components/player/snow"

test("isWinter is true from December through February by the local date", () => {
  assert.equal(isWinter(new Date(2026, 10, 30)), false)
  assert.equal(isWinter(new Date(2026, 11, 1)), true)
  assert.equal(isWinter(new Date(2027, 0, 15)), true)
  assert.equal(isWinter(new Date(2028, 1, 29)), true)
  assert.equal(isWinter(new Date(2027, 2, 1)), false)
})
