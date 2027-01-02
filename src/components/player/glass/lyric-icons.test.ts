import assert from "node:assert/strict"
import { test } from "node:test"

import { buildPhrases } from "@/lib/lyrics/phrases"
import { lyricIcon, pickIcons } from "./lyric-icons"

/** The word in brackets, between its neighbors */
function icon(text: string): string | undefined {
  const words = text.split(" ")
  const i = words.findIndex((word) => word.startsWith("["))
  return lyricIcon(words[i], words[i - 1], words[i + 1])?.name
}
const check = (cases: [text: string, name: string | undefined][]) => {
  for (const [text, name] of cases) assert.equal(icon(text), name, text)
}

test("words that only look like a noun with a particle get no icon", () => {
  check([
    ["그건 [별로] 인데", undefined],
    ["[별로야]", undefined],
    ["[불만] 있어", undefined],
    ["[비만]", undefined],
    ["[잠만] 기다려", undefined],
    ["나와는 [달리] 너는", undefined],
    ["마음이 [달아]", undefined],
    ["[바람나]", undefined],
  ])
})

test("the real nouns still get one", () => {
  check([
    ["저 [별을] 봐", "star"],
    ["[별처럼] 빛나", "star"],
    ["[불빛] 아래", "lightbulb"],
    ["[달이] 뜨면", "moon-stars"],
    ["너를 [사랑해]", "heart"],
    ["[Stars,] they fall", "star"],
  ])
})

test("neighbors decide between meanings", () => {
  check([
    ["[별] 수 없이", undefined],
    ["[별] 하나", "star"],
    ["벌써 두 [달이] 지나", undefined],
    ["네가 떠나는 [바람에] 나는", undefined],
    ["불어오는 [바람에] 실려", "wind"],
    ["하얀 [눈이] 내리면", "snowflake"],
    ["두 [눈을] 감고", "eye"],
    ["[눈이] 부시게", "sparkle"],
    ["[불을] 꺼 줘", "lightbulb"],
    ["내가 [산] 신발", undefined],
    ["저 [산] 너머", "mountains"],
    ["그럴 [지도] 몰라", undefined],
    ["너에게 [달려] 있어", undefined],
    ["너에게 [달려] 갈게", "person-simple-run"],
    ["[lie] down here", undefined],
    ["don't [lie] again", "masks"],
    ["you [drive] me crazy", undefined],
    ["every [time] we met", undefined],
    ["run out of [time]", "clock"],
    ["we [rose] early", undefined],
  ])
})

test("love is found however it is written", () => {
  check([
    ["[LOVE]", "heart"],
    ["[(Love,]", "heart"],
    ["[L-O-V-E]", "heart"],
    ["[Love's] gone", "heart"],
    ["keep on [lovin']", "heart"],
    ["[LOVE를] 줘", "heart"],
    ["[사랑이었다]", "heart"],
    ["[러브] 송", "heart"],
    ["[사랑니]", undefined],
    ["[glove]", undefined],
  ])
})

test("every phrase with love gets a heart, also when it repeats or stands next to another word", () => {
  const lines = ["LOVE", "LOVE", "LOVE", "night love", "hello there"].map((text, i) => ({ time: i * 4, text }))
  const names = pickIcons(buildPhrases(lines, 30)).map((icon) => icon?.name)
  assert.deepEqual(names.slice(0, 4), ["heart", "heart", "heart", "heart"])
})

test("words with a similar beginning are not mixed up", () => {
  check([
    ["마음이 [아파]", "bandaids"],
    ["우리 [아파트]", "buildings"],
    ["[아프리카]", undefined],
  ])
})
