import type { IpadicFeatures } from "@patdx/kuromoji"
import { englishReading, type PronouncingDictionary } from "./english"
import { kanaReading } from "./kana"
import { detectReadingLang, japanese, type ReadingScript } from "./language"

export type Tokenizer = { tokenize(text: string): IpadicFeatures[] }
export type ReadingResources = {
  japanese(): Promise<Tokenizer>
  english(): Promise<PronouncingDictionary>
}

function japaneseReading(text: string, tokenizer: Tokenizer, script: ReadingScript): string {
  const groups: string[] = []
  let prefix = false
  for (const token of tokenizer.tokenize(text)) {
    const sound = token.pronunciation && token.pronunciation !== "*" ? token.pronunciation : token.surface_form
    const attach = token.pos === "助詞" || token.pos === "助動詞"
      || token.pos_detail_1 === "接尾" || token.pos_detail_1 === "非自立"
    if (groups.length && (attach || prefix)) groups[groups.length - 1] += sound
    else groups.push(sound)
    prefix = token.pos === "接頭詞"
  }
  return groups.map((sound, i) => kanaReading(sound, script, groups[i + 1])).join(" ")
}

export async function readLines(
  lines: readonly string[], script: ReadingScript, resources: ReadingResources,
): Promise<(string | null)[]> {
  const lang = detectReadingLang(lines)
  if (!lang || (lang === "en" && script === "latin")) return lines.map(() => null)
  const needsJapanese = lang === "ja" && lines.some((line) => japanese.test(line))
  const needsEnglish = script === "hangul" && lines.some((line) => /[A-Za-z]/.test(line))
  const [tokenizer, dictionary] = await Promise.all([
    needsJapanese ? resources.japanese() : undefined,
    needsEnglish ? resources.english() : undefined,
  ])
  return lines.map((line) => {
    let reading = line
    if (tokenizer) {
      reading = reading.replace(/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー々〆]+/gu,
        (text) => japaneseReading(text, tokenizer, script))
    }
    if (dictionary) reading = englishReading(reading, dictionary)
    return reading === line ? null : reading
  })
}
