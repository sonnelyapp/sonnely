export type ReadingScript = "hangul" | "latin"

export const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u
export const japanese = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u
const hangul = /\p{Script=Hangul}/u

/** Song level: kana takes priority; English needs a majority of sung lines. */
export function detectReadingLang(lines: readonly string[]): "ja" | "en" | null {
  if (lines.some((line) => kana.test(line))) return "ja"
  if (lines.some((line) => hangul.test(line))) return null
  const sung = lines.filter((line) => /\p{L}/u.test(line))
  if (!sung.length) return null
  const latin = sung.filter((line) => {
    const letters = line.match(/\p{L}/gu) ?? []
    return letters.filter((letter) => /\p{Script=Latin}/u.test(letter)).length > letters.length / 2
  })
  return latin.length > sung.length / 2 ? "en" : null
}
