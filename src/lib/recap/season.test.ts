import assert from "node:assert/strict"
import { it } from "node:test"

import { recapSeasonYear } from "./season"

it("offers a year's recap from December 1 to January 31", () => {
  assert.equal(recapSeasonYear(new Date(2026, 10, 30, 23, 59)), null)
  assert.equal(recapSeasonYear(new Date(2026, 11, 1)), 2026)
  assert.equal(recapSeasonYear(new Date(2027, 0, 31, 23, 59)), 2026)
  assert.equal(recapSeasonYear(new Date(2027, 1, 1)), null)
})
