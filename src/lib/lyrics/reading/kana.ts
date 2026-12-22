import { addFinal, lastVowel } from "./hangul"
import type { ReadingScript } from "./language"

const rows = [
  ["あいうえお", "아 이 우 에 오", "a i u e o"],
  ["かきくけこ", "카 키 쿠 케 코", "ka ki ku ke ko"],
  ["がぎぐげご", "가 기 구 게 고", "ga gi gu ge go"],
  ["さしすせそ", "사 시 스 세 소", "sa shi su se so"],
  ["ざじずぜぞ", "자 지 즈 제 조", "za ji zu ze zo"],
  ["たちつてと", "타 치 츠 테 토", "ta chi tsu te to"],
  ["だぢづでど", "다 지 즈 데 도", "da ji zu de do"],
  ["なにぬねの", "나 니 누 네 노", "na ni nu ne no"],
  ["はひふへほ", "하 히 후 헤 호", "ha hi fu he ho"],
  ["ばびぶべぼ", "바 비 부 베 보", "ba bi bu be bo"],
  ["ぱぴぷぺぽ", "파 피 푸 페 포", "pa pi pu pe po"],
  ["まみむめも", "마 미 무 메 모", "ma mi mu me mo"],
  ["らりるれろ", "라 리 루 레 로", "ra ri ru re ro"],
  ["やゆよわゐゑをゔ", "야 유 요 와 이 에 오 부", "ya yu yo wa i e o vu"],
  ["ぁぃぅぇぉゃゅょゎ", "아 이 우 에 오 야 유 요 와", "a i u e o ya yu yo wa"],
]

const mora = new Map<string, [string, string]>()
for (const [letters, hangul, latin] of rows) {
  Array.from(letters).forEach((letter, i) => mora.set(letter, [hangul.split(" ")[i], latin.split(" ")[i]]))
}
const blends = [
  ["き", "캬 큐 쿄", "kya kyu kyo"], ["ぎ", "갸 규 교", "gya gyu gyo"],
  ["し", "샤 슈 쇼", "sha shu sho"], ["じ", "자 주 조", "ja ju jo"],
  ["ち", "차 추 초", "cha chu cho"], ["ぢ", "자 주 조", "ja ju jo"],
  ["に", "냐 뉴 뇨", "nya nyu nyo"], ["ひ", "햐 휴 효", "hya hyu hyo"],
  ["び", "뱌 뷰 뵤", "bya byu byo"], ["ぴ", "퍄 퓨 표", "pya pyu pyo"],
  ["み", "먀 뮤 묘", "mya myu myo"], ["り", "랴 류 료", "rya ryu ryo"],
]
for (const [base, hangul, latin] of blends) {
  Array.from("ゃゅょ").forEach((small, i) => mora.set(base + small, [hangul.split(" ")[i], latin.split(" ")[i]]))
}
for (const [key, hangul, latin] of [
  ["ふぁ", "파", "fa"], ["ふぃ", "피", "fi"], ["ふぇ", "페", "fe"], ["ふぉ", "포", "fo"],
  ["てぃ", "티", "ti"], ["でぃ", "디", "di"], ["とぅ", "투", "tu"], ["どぅ", "두", "du"],
  ["しぇ", "셰", "she"], ["じぇ", "제", "je"], ["ちぇ", "체", "che"],
  ["うぃ", "위", "wi"], ["うぇ", "웨", "we"], ["うぉ", "워", "wo"],
  ["ゔぁ", "바", "va"], ["ゔぃ", "비", "vi"], ["ゔぇ", "베", "ve"], ["ゔぉ", "보", "vo"],
]) mora.set(key, [hangul, latin])

export function kanaReading(input: string, script: ReadingScript, following = ""): string {
  const source = input.normalize("NFKC").replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
  let result = ""
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (char === "っ") {
      const next = mora.get(source.slice(i + 1, i + 3)) ?? mora.get(source[i + 1])
      result = script === "hangul" ? addFinal(result, "ㅅ") : result + (next?.[1].startsWith("ch") ? "t" : next?.[1][0] ?? "t")
      continue
    }
    if (char === "ん") {
      const next = source[i + 1] ?? following.normalize("NFKC").replace(/[ァ-ヶ]/g,
        (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))[0] ?? ""
      if (script === "hangul") {
        const final = /[かきくけこがぎぐげご]/.test(next) ? "ㅇ" : /[まみむめもばびぶべぼぱぴぷぺぽ]/.test(next) ? "ㅁ" : "ㄴ"
        result = addFinal(result, final)
      } else {
        result += /[あいうえおやゆよ]/.test(next) ? "n'" : "n"
      }
      continue
    }
    if (char === "ー") {
      if (script === "hangul") result += lastVowel(result)
      else result = result.replace(/([aeiou])$/, (vowel) => ({ a: "ā", e: "ē", i: "ī", o: "ō", u: "ū" })[vowel] ?? vowel)
      continue
    }
    const pair = mora.get(source.slice(i, i + 2))
    const value = pair ?? mora.get(char)
    result += value ? value[script === "hangul" ? 0 : 1] : char
    if (pair) i++
  }
  return result
}
