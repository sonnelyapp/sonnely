import assert from "node:assert/strict"
import { test } from "node:test"
import { dictionary } from "cmu-pronouncing-dictionary"
import { commonEnglish } from "./common-english.fixture"
import { arpabetToHangul, englishWord } from "./english"

test("the manually reviewed vocabulary has 308 distinct words", () => {
  assert.equal(commonEnglish.length, 308)
  assert.equal(new Set(commonEnglish.map(({ word }) => word.toLowerCase())).size, 308)
})

for (const { word, reading } of commonEnglish) {
  test(`reviewed English vocabulary: ${word}`, () => assert.equal(englishWord(word, dictionary), reading))
}

test("English phoneme rules generalize beyond the vocabulary list", () => {
  assert.equal(arpabetToHangul("ER0 EY1"), "어레이")
  assert.equal(arpabetToHangul("M UW1 N L AY2 T"), "문라이트")
  assert.equal(arpabetToHangul("S AH1 M W EH2 R"), "섬웨어")
  assert.equal(arpabetToHangul("F L AW1 ER0"), "플라워")
  assert.equal(arpabetToHangul("P L AE1 T S"), "플랫츠")
  assert.equal(arpabetToHangul("AE1 N T S"), "앤츠")
  assert.equal(arpabetToHangul("D IY1 P"), "딥")
  assert.equal(arpabetToHangul("F R EH1 N D Z"), "프렌즈")
  assert.equal(englishWord("singing", dictionary), "싱잉")
  assert.equal(englishWord("bringing", dictionary), "브링잉")
  assert.equal(englishWord("clouds", dictionary), "클라우즈")
  assert.equal(englishWord("promise", dictionary), "프로미스")
  assert.equal(englishWord("chances", dictionary), "챈시즈")
  assert.equal(englishWord("places", dictionary), "플레이시즈")
  assert.equal(englishWord("falling", dictionary), "폴링")
  assert.equal(englishWord("bottle", dictionary), "바틀")
  assert.equal(englishWord("candles", dictionary), "캔들즈")
  assert.equal(englishWord("seven", dictionary), "세븐")
  assert.equal(englishWord("tobacco", dictionary), "투배코")
  assert.equal(englishWord("about", {}), "about")
  assert.equal(englishWord("goodbye", {}), "goodbye")
})
