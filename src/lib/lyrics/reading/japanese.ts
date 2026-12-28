import type { IpadicFeatures } from "@patdx/kuromoji"
import { kanaReading } from "./kana"
import type { ReadingScript } from "./language"

export type Tokenizer = { tokenize(text: string): IpadicFeatures[] }

type Sandhi = readonly [string, string]
const counters: Record<string, Record<string, Sandhi>> = {
  杯: {
    一: ["イッ", "パイ"], 三: ["サン", "バイ"], 六: ["ロッ", "パイ"], 八: ["ハッ", "パイ"],
    十: ["ジュッ", "パイ"], 百: ["*ッ", "パイ"], 千: ["セン", "バイ"],
  },
  本: {
    一: ["イッ", "ポン"], 三: ["サン", "ボン"], 六: ["ロッ", "ポン"], 八: ["ハッ", "ポン"],
    十: ["ジュッ", "ポン"], 百: ["*ッ", "ポン"], 千: ["セン", "ボン"],
  },
  回: {
    一: ["イッ", "カイ"], 六: ["ロッ", "カイ"], 八: ["ハッ", "カイ"], 十: ["ジュッ", "カイ"], 百: ["*ッ", "カイ"],
  },
  匹: {
    一: ["イッ", "ピキ"], 三: ["サン", "ビキ"], 六: ["ロッ", "ピキ"], 八: ["ハッ", "ピキ"],
    十: ["ジュッ", "ピキ"], 百: ["*ッ", "ピキ"], 千: ["セン", "ビキ"],
  },
  歳: { 一: ["イッ", "サイ"], 八: ["ハッ", "サイ"], 十: ["ジュッ", "サイ"] },
  分: {
    一: ["イッ", "プン"], 三: ["サン", "プン"], 六: ["ロッ", "プン"], 八: ["ハッ", "プン"],
    百: ["*ッ", "プン"], 千: ["セン", "プン"],
  },
  百: { 三: ["サン", "ビャク"], 六: ["ロッ", "ピャク"], 八: ["ハッ", "ピャク"] },
  千: { 一: ["イッ", "セン"], 三: ["サン", "ゼン"], 八: ["ハッ", "セン"] },
}
const counterNames = new Set([...Object.keys(counters), "人"])

function sound(token: IpadicFeatures): string {
  return token.pronunciation && token.pronunciation !== "*" ? token.pronunciation : token.surface_form
}

function countedTokens(tokens: IpadicFeatures[], script: ReadingScript): IpadicFeatures[] {
  const result: IpadicFeatures[] = []
  for (let i = 0; i < tokens.length; i++) {
    const first = tokens[i]
    if (first.pos_detail_1 !== "数") {
      result.push(first)
      continue
    }
    const run = [first]
    while (tokens[i + 1]?.pos_detail_1 === "数") run.push(tokens[++i])
    const next = tokens[i + 1]
    if (next?.pos_detail_1 === "接尾" && counterNames.has(next.surface_form)) run.push(tokens[++i])
    const parts = run.map(sound)
    const surfaces = run.map((token) => token.surface_form)
    const whole = surfaces.join("")
    if (whole === "一人" || whole === "二人") parts.splice(0, parts.length, whole === "一人" ? "ヒトリ" : "フタリ")
    else if (whole === "二十歳") parts.splice(0, parts.length, "ハタチ")
    else {
      for (let j = 1; j < run.length; j++) {
        const rule = counters[surfaces[j]]?.[surfaces[j - 1]]
        if (!rule) continue
        parts[j - 1] = rule[0] === "*ッ" ? parts[j - 1].replace(/ク$/, "ッ") : rule[0]
        parts[j] = rule[1]
        // These requested counter spellings are exceptions to the general ㅅ geminate rule.
        if (script === "hangul" && surfaces[j - 1] === "一" && surfaces[j] === "回") parts[j - 1] = "익"
        if (script === "hangul" && surfaces[j - 1] === "六" && surfaces[j] === "本") parts[j - 1] = "롭"
      }
    }
    result.push({ ...first, surface_form: whole, pronunciation: parts.join("") })
  }
  return result
}

export function japaneseReading(text: string, tokenizer: Tokenizer, script: ReadingScript): string {
  const groups: string[] = []
  let prefix = false
  let previousCount = false
  for (const token of countedTokens(tokenizer.tokenize(text), script)) {
    let pronunciation = sound(token)
    if (token.pos === "助動詞" && token.surface_form === "う") pronunciation = "ー"
    if (token.pos === "助動詞" && token.surface_form === "よう") pronunciation = "ヨー"
    const particle = token.pos === "助詞" && (script === "hangul" || token.pos_detail_1 === "接続助詞")
    // IPADIC sometimes labels count + で as a copula rather than a case particle.
    const separateCountDe = script === "latin" && previousCount && token.surface_form === "で"
    const attach = !separateCountDe && (particle || token.pos === "助動詞"
      || token.pos_detail_1 === "接尾" || token.pos_detail_1 === "非自立")
    if (groups.length && (attach || prefix)) groups[groups.length - 1] += pronunciation
    else groups.push(pronunciation)
    prefix = token.pos === "接頭詞"
    previousCount = token.pos_detail_1 === "数"
  }
  return groups.map((pronunciation, i) => kanaReading(pronunciation, script,
    script === "hangul" ? groups[i + 1] : "")).join(" ")
}
