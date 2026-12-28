import assert from "node:assert/strict"
import { before, test } from "node:test"
import { createRequire } from "node:module"
import { dirname, resolve } from "node:path"
import { TokenizerBuilder } from "@patdx/kuromoji"
import NodeDictionaryLoader from "@patdx/kuromoji/node"
import { dictionary } from "cmu-pronouncing-dictionary"
import { readLines } from "./engine"
import type { Tokenizer } from "./japanese"
import { arpabetToHangul, englishReading, englishWord } from "./english"
import { kanaReading } from "./kana"
import { detectReadingLang } from "./language"

let tokenizer: Tokenizer
before(async () => {
  const require = createRequire(import.meta.url)
  tokenizer = await new TokenizerBuilder({
    loader: new NodeDictionaryLoader({ dic_path: resolve(dirname(require.resolve("@patdx/kuromoji")), "../dict") }),
  }).build()
})
const resources = { japanese: async () => tokenizer, english: async () => dictionary }

test("song language: kana wins, English needs most textual lines, Hangul excludes English", () => {
  for (const lines of [[], ["", "123 🎵"], ["한국어", "hello"], ["世界"], ["hello", "世界"], ["hello", "bonjour", "안녕"]]) {
    assert.equal(detectReadingLang(lines), null, JSON.stringify(lines))
  }
  assert.equal(detectReadingLang(["hello", "세계", "かな"]), "ja")
  assert.equal(detectReadingLang(["カタカナ"]), "ja")
  assert.equal(detectReadingLang(["ｶﾀｶﾅ"]), "ja")
  assert.equal(detectReadingLang(["hello", "123", "!", "world", "世界"]), "en")
})

test("Japanese consonant rows are position independent", () => {
  assert.equal(kanaReading("カキクケコ タチツテト ザジズゼゾ", "hangul"), "카키쿠케코 타치츠테토 자지즈제조")
  assert.equal(kanaReading("アカキクケコ アタチツテト", "hangul"), "아카키쿠케코 아타치츠테토")
  assert.equal(kanaReading("シャ チャ ジャ フ ヲ", "hangul"), "샤 차 자 후 오")
  assert.equal(kanaReading("キャキュキョ ファフィフェフォ ティディ", "hangul"), "캬큐쿄 파피페포 티디")
})

test("Japanese gemination, assimilated nasal and vowel length", () => {
  assert.equal(kanaReading("キット", "hangul"), "킷토")
  assert.equal(kanaReading("サンカ サンガ サンマ サンバ サンパ サンタ サン", "hangul"), "상카 상가 삼마 삼바 삼파 산타 산")
  assert.equal(kanaReading("アリガトー コーヒー ショー", "hangul"), "아리가토오 코오히이 쇼오")
  assert.equal(kanaReading("ホン", "hangul", "ガ"), "홍")
})

test("Hepburn romanization keeps long vowels explicit and disambiguates n", () => {
  assert.equal(kanaReading("シ チ ツ ジ フ シャ チャ ジャ ヲ", "latin"), "shi chi tsu ji fu sha cha ja o")
  assert.equal(kanaReading("マッチ キット ショー シンヤ", "latin"), "matchi kitto shō shin'ya")
  assert.equal(kanaReading("ほん", "latin", "あ"), "hon'")
})

test("real IPADIC pronunciation handles particles, auxiliaries and spacing", async () => {
  const lines = ["君の名は", "私は駅へ本を運びます。", "ありがとう", "猫が走っています。"]
  const actual = await readLines(lines, "hangul", resources)
  assert.equal(actual[0], "키미노 나와")
  assert.equal(actual[1], "와타시와 에키에 혼오 하코비마스。")
  assert.equal(actual[2], "아리가토오")
  assert.equal(actual[3], "네코가 하싯테이마스。")
  assert.equal((await readLines(lines, "latin", resources))[0], "kimi no na wa")
})

const requiredEnglish: Record<string, string> = {
  love: "러브", you: "유", night: "나이트", heart: "하트", world: "월드", strong: "스트롱", girl: "걸",
  baby: "베이비", forever: "포에버", dream: "드림", think: "싱크", this: "디스", beautiful: "뷰티풀",
  change: "체인지", wish: "위시", music: "뮤직", watch: "워치", "I'm": "아임", "don't": "돈트", running: "러닝",
}
for (const [word, expected] of Object.entries(requiredEnglish)) {
  test(`English required example: ${word}`, () => assert.equal(englishWord(word, dictionary), expected))
}

test("ARPAbet conversion works without a spelling lookup and rejects unknown phones", () => {
  assert.equal(arpabetToHangul("S T R AO1 NG"), "스트롱")
  assert.equal(arpabetToHangul("M Y UW1 Z IH0 K"), "뮤직")
  assert.equal(arpabetToHangul("M IH1 S T"), "미스트")
  assert.equal(arpabetToHangul("B L UW1"), "블루")
  assert.equal(arpabetToHangul("S L OW1"), "슬로")
  assert.equal(arpabetToHangul("B AA1 K S"), "박스")
  assert.equal(arpabetToHangul("N IH1 R"), "니어")
  assert.equal(arpabetToHangul("D AO1 R"), "도어")
  assert.equal(arpabetToHangul("NOTAPHONE"), null)
  assert.equal(arpabetToHangul("constructor"), null)
})

test("slang, curly apostrophes, dropped g and out-of-dictionary words", () => {
  assert.equal(englishReading("gonna wanna gotta 'cause ain't runnin'", dictionary), "거너 워너 가터 커즈 에인트 러닝")
  assert.equal(englishReading("I’m don’t runnin’", dictionary), "아임 돈트 러닝")
  assert.equal(englishReading("'Cause I ain't", dictionary), "커즈 아이 에인트")
  assert.equal(englishReading("Zzyqxblorp __proto__ constructor", {}), "Zzyqxblorp __proto__ constructor")
  assert.equal(englishReading("résumé café café U2 R2D2", dictionary), "résumé café café U2 R2D2")
  assert.equal(englishWord("123", { "123": "W AH1 N" }), "123")
  assert.equal(typeof englishWord("constructor", dictionary), "string")
  assert.ok(!englishWord("constructor", dictionary).includes("function"))
  assert.equal(englishReading("'love' (you) 123 🎵", dictionary), "'러브' (유) 123 🎵")
})

test("mixed scripts preserve punctuation, numbers, emoji and paired brackets", async () => {
  const line = "私は (love [you]) １２３ 42 🎵"
  const hangul = (await readLines([line], "hangul", resources))[0]
  assert.equal(hangul, "와타시와 (러브 [유]) １２３ 42 🎵")
  assert.equal((await readLines([line], "latin", resources))[0], "watashi wa (love [you]) １２３ 42 🎵")
  assert.deepEqual(await readLines(["hello", "", "123 🎵", "Zzyqxblorp"], "hangul", resources), ["헬로", null, null, null])
})

test("resources are lazy, one output per line, and failures reject without a partial result", async () => {
  const never = () => { throw new Error("Unexpected dictionary load") }
  assert.deepEqual(await readLines(["hello"], "latin", { japanese: never, english: never }), [null])
  assert.deepEqual(await readLines(["안녕"], "hangul", { japanese: never, english: never }), [null])
  assert.deepEqual(await readLines(["かな love"], "latin", { japanese: resources.japanese, english: never }), ["ka na love"])
  await assert.rejects(readLines(["かな"], "hangul", { japanese: async () => { throw new Error("Offline") }, english: never }), /Offline/)
})
