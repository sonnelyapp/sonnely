import assert from "node:assert/strict"
import { before, test } from "node:test"
import { createRequire } from "node:module"
import { dirname, resolve } from "node:path"
import { TokenizerBuilder } from "@patdx/kuromoji"
import NodeDictionaryLoader from "@patdx/kuromoji/node"
import { japaneseReading } from "./japanese"
import type { Tokenizer } from "./japanese"

let tokenizer: Tokenizer
before(async () => {
  const require = createRequire(import.meta.url)
  tokenizer = await new TokenizerBuilder({
    loader: new NodeDictionaryLoader({ dic_path: resolve(dirname(require.resolve("@patdx/kuromoji")), "../dict") }),
  }).build()
})

const counters = [
  ["一人", "히토리", "hitori"], ["二人", "후타리", "futari"],
  ["一杯", "잇파이", "ippai"], ["三杯", "삼바이", "sanbai"], ["六杯", "롯파이", "roppai"],
  ["八杯", "핫파이", "happai"], ["十杯", "줏파이", "juppai"], ["百杯", "햣파이", "hyappai"], ["千杯", "셈바이", "senbai"],
  ["一本", "잇폰", "ippon"], ["三本", "삼본", "sanbon"], ["六本", "롭폰", "roppon"],
  ["八本", "핫폰", "happon"], ["十本", "줏폰", "juppon"], ["百本", "햣폰", "hyappon"], ["千本", "셈본", "senbon"],
  ["一回", "익카이", "ikkai"], ["六回", "롯카이", "rokkai"], ["八回", "핫카이", "hakkai"],
  ["十回", "줏카이", "jukkai"], ["百回", "햣카이", "hyakkai"],
  ["一匹", "잇피키", "ippiki"], ["三匹", "삼비키", "sanbiki"], ["六匹", "롯피키", "roppiki"],
  ["八匹", "핫피키", "happiki"], ["十匹", "줏피키", "juppiki"], ["百匹", "햣피키", "hyappiki"], ["千匹", "셈비키", "senbiki"],
  ["一歳", "잇사이", "issai"], ["八歳", "핫사이", "hassai"], ["十歳", "줏사이", "jussai"], ["二十歳", "하타치", "hatachi"],
  ["一分", "잇푼", "ippun"], ["三分", "삼푼", "sanpun"], ["六分", "롯푼", "roppun"], ["八分", "핫푼", "happun"],
  ["百分", "햣푼", "hyappun"], ["千分", "셈푼", "senpun"],
  ["三百", "삼뱌쿠", "sanbyaku"], ["六百", "롯퍄쿠", "roppyaku"], ["八百", "핫퍄쿠", "happyaku"],
  ["一千", "잇센", "issen"], ["三千", "산젠", "sanzen"], ["八千", "핫센", "hassen"],
]
for (const [input, hangul, latin] of counters) {
  test(`Japanese counter: ${input}`, () => {
    assert.equal(japaneseReading(input, tokenizer, "hangul"), hangul)
    assert.equal(japaneseReading(input, tokenizer, "latin"), latin)
  })
}

test("people counters attach particles, preserve compounds and keep larger numbers regular", () => {
  assert.equal(japaneseReading("一人で", tokenizer, "hangul"), "히토리데")
  assert.equal(japaneseReading("二人の", tokenizer, "hangul"), "후타리노")
  assert.equal(japaneseReading("一人で", tokenizer, "latin"), "hitori de")
  assert.equal(japaneseReading("二人でいよう", tokenizer, "latin"), "futari de iyō")
  assert.equal(japaneseReading("一人ぼっち", tokenizer, "hangul"), "히토리봇치")
  assert.equal(japaneseReading("一人称", tokenizer, "latin"), "ichininshō")
  assert.equal(japaneseReading("十一人", tokenizer, "latin"), "jūichinin")
  assert.equal(japaneseReading("三百本", tokenizer, "latin"), "sanbyappon")
  assert.equal(japaneseReading("十分だ", tokenizer, "latin"), "jūbunda")
})

for (const [input, hangul, latin] of [
  ["歩こう", "아루코오", "arukō"], ["でしょう", "데쇼오", "deshō"],
  ["いよう", "이요오", "iyō"], ["走り出そう", "하시리다소오", "hashiridasō"],
  ["食べよう", "타베요오", "tabeyō"], ["思う", "오모우", "omou"],
]) {
  test(`Japanese volitional auxiliary: ${input}`, () => {
    assert.equal(japaneseReading(input, tokenizer, "hangul"), hangul)
    assert.equal(japaneseReading(input, tokenizer, "latin"), latin)
  })
}

test("Latin separates case particles but keeps conjunctive particles and auxiliaries attached", () => {
  assert.equal(japaneseReading("私は駅へ本を運びます", tokenizer, "latin"), "watashi wa eki e hon o hakobimasu")
  assert.equal(japaneseReading("読んでいれば着いた", tokenizer, "latin"), "yondeireba tsuita")
  assert.equal(japaneseReading("歩いていた", tokenizer, "latin"), "aruiteita")
  assert.equal(japaneseReading("私は駅へ", tokenizer, "hangul"), "와타시와 에키에")
})
