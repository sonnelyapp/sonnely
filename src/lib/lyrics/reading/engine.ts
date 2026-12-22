import type { IpadicFeatures } from "@patdx/kuromoji"
import { englishReading, type PronouncingDictionary } from "./english"
import { japaneseReading } from "./japanese"
import { detectReadingLang, japanese, type ReadingScript } from "./language"

export type Tokenizer = { tokenize(text: string): IpadicFeatures[] }
export type ReadingResources = {
  japanese(): Promise<Tokenizer>
  english(): Promise<PronouncingDictionary>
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
