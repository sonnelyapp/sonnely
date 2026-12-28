import assert from "node:assert/strict"
import { test } from "node:test"

import { koreanIs, shortAlbum, shortTitle } from "./titles"

test("shortTitle drops credits only", () => {
  assert.equal(shortTitle("KISS KISS KISS (Prod. by Hukky Shibaseki) [feat. SUNWOO]"), "KISS KISS KISS")
  assert.equal(shortTitle("Rose (feat. Skinny Brown & Homeboy)"), "Rose")
  assert.equal(shortTitle("Song (feat. A (of B)) (Live)"), "Song (Live)")
  assert.equal(shortTitle("노스탈지아 (Band ver.)"), "노스탈지아 (Band ver.)")
  assert.equal(shortTitle("Feature (Product)"), "Feature (Product)")
  assert.equal(shortTitle("(feat. Nobody)"), "(feat. Nobody)")
})

test("shortAlbum drops the release type", () => {
  assert.equal(shortAlbum("SS-POP - EP"), "SS-POP")
  assert.equal(shortAlbum("STEP"), "STEP")
})

test("koreanIs follows the last sound", () => {
  assert.equal(koreanIs("고백"), "이에요")
  assert.equal(koreanIs("사계"), "예요")
  assert.equal(koreanIs("Rose"), "예요")
  assert.equal(koreanIs("Moon!"), "이에요")
  assert.equal(koreanIs("(1+2)"), "예요")
  assert.equal(koreanIs("?"), "예요")
})
