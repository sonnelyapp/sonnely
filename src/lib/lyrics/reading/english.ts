import { addFinal, syllable } from "./hangul"

export type PronouncingDictionary = Readonly<Record<string, string>>

const vowels: Record<string, string> = {
  AA: "ㅏ", AE: "ㅐ", AH: "ㅓ", AO: "ㅗ", AW: "ㅏ", AY: "ㅏ", EH: "ㅔ", ER: "ㅓ",
  EY: "ㅔ", IH: "ㅣ", IY: "ㅣ", OW: "ㅗ", OY: "ㅗ", UH: "ㅜ", UW: "ㅜ",
}
const consonants: Record<string, string> = {
  B: "ㅂ", CH: "ㅊ", D: "ㄷ", DH: "ㄷ", F: "ㅍ", G: "ㄱ", HH: "ㅎ", JH: "ㅈ", K: "ㅋ",
  L: "ㄹ", M: "ㅁ", N: "ㄴ", NG: "ㅇ", P: "ㅍ", R: "ㄹ", S: "ㅅ", SH: "ㅅ", T: "ㅌ",
  TH: "ㅅ", V: "ㅂ", W: "ㅇ", Y: "ㅇ", Z: "ㅈ", ZH: "ㅈ",
}
const slang: Record<string, string> = {
  gonna: "거너", wanna: "워너", gotta: "가터", "'cause": "커즈", cause: "커즈", "ain't": "에인트",
}

// Established loanword spellings differ from a literal rendering of these CMU vowels.
const conventional: Record<string, string> = { beautiful: "뷰티풀", forever: "포에버" }

function epenthetic(phone: string): string {
  if (phone === "SH" || phone === "ZH") return syllable(consonants[phone], "ㅣ")
  if (phone === "CH" || phone === "JH") return syllable(consonants[phone], "ㅣ")
  return syllable(consonants[phone], "ㅡ")
}

/** Render ARPAbet syllables with Korean loanword-style clusters and codas. */
export function arpabetToHangul(pronunciation: string): string | null {
  const phones = pronunciation.trim().split(/\s+/).map((phone) => phone.replace(/[012]$/, ""))
  if (phones.some((phone) => !Object.hasOwn(vowels, phone) && !Object.hasOwn(consonants, phone))) return null
  let result = ""
  let index = 0
  while (index < phones.length) {
    const onset: string[] = []
    while (index < phones.length && !(phones[index] in vowels)) onset.push(phones[index++])
    if (index === phones.length) {
      for (const phone of onset) result += epenthetic(phone)
      break
    }
    const vowelPhone = phones[index++]
    let vowel = vowels[vowelPhone]
    const glide = onset.at(-1)
    if (glide === "Y" || glide === "W") {
      onset.pop()
      const glides: Record<string, string> = glide === "Y"
        ? { "ㅏ": "ㅑ", "ㅐ": "ㅒ", "ㅓ": "ㅕ", "ㅔ": "ㅖ", "ㅗ": "ㅛ", "ㅜ": "ㅠ" }
        : { "ㅏ": "ㅝ", "ㅐ": "ㅙ", "ㅓ": "ㅝ", "ㅔ": "ㅞ", "ㅗ": "ㅝ", "ㅜ": "ㅜ", "ㅣ": "ㅟ" }
      vowel = glides[vowel] ?? vowel
    }
    const initial = onset.pop()
    for (const phone of onset) result += epenthetic(phone)
    if (initial === "L" && onset.length) result = addFinal(result, "ㄹ")
    if ((initial === "SH" || initial === "ZH") && vowel !== "ㅣ") {
      vowel = ({ "ㅏ": "ㅑ", "ㅓ": "ㅕ", "ㅗ": "ㅛ", "ㅜ": "ㅠ", "ㅔ": "ㅖ" } as Record<string, string>)[vowel] ?? vowel
    }
    result += syllable(initial ? consonants[initial] : "ㅇ", vowel)
    if (vowelPhone === "AY" || vowelPhone === "EY" || vowelPhone === "OY") result += "이"
    if (vowelPhone === "AW") result += "우"

    const end = phones.findIndex((phone, i) => i >= index && phone in vowels)
    const consonantEnd = end === -1 ? phones.length : end
    let codaEnd = consonantEnd
    if (end !== -1 && codaEnd > index) {
      codaEnd--
      if ((phones[codaEnd] === "Y" || phones[codaEnd] === "W") && codaEnd > index) codaEnd--
    }
    // An intervocalic L is written on both sides, as in Korean loanwords.
    if (end !== -1 && phones[codaEnd] === "L") result = addFinal(result, "ㄹ")
    const codaStart = index
    while (index < codaEnd) {
      const phone = phones[index++]
      if (phone === "R" && ["IH", "IY", "EH"].includes(vowelPhone)) {
        result += "어"
        continue
      }
      if (phone === "R" && vowelPhone === "AO" && index === phones.length) {
        result += "어"
        continue
      }
      if (phone === "R" && ["AA", "AO", "ER"].includes(vowelPhone)) continue
      const final = ({ M: "ㅁ", N: "ㄴ", NG: "ㅇ", L: "ㄹ" } as Record<string, string>)[phone]
      if (final) {
        result = addFinal(result, final)
      } else if (["K", "P", "T"].includes(phone)
        && (["AE", "AH", "EH", "IH", "UH"].includes(vowelPhone) || (vowelPhone === "AA" && phone !== "T"))
        && index - 1 === codaStart && (index === codaEnd || ["S", "T"].includes(phones[index]))) {
        result = addFinal(result, ({ K: "ㄱ", P: "ㅂ", T: "ㅅ" } as Record<string, string>)[phone])
      } else {
        result += epenthetic(phone)
      }
    }
  }
  return result || null
}

export function englishWord(word: string, dictionary: PronouncingDictionary): string {
  if (/\p{N}/u.test(word)) return word
  const key = word.toLowerCase().replace(/’/g, "'")
  if (Object.hasOwn(slang, key)) return slang[key]
  const dropped = key.match(/^([a-z]+)in'$/)
  const lookup = dropped ? dropped[1] + "ing" : key
  const pronunciation = Object.hasOwn(dictionary, lookup) ? dictionary[lookup] : undefined
  if (!pronunciation) return word
  if (Object.hasOwn(conventional, lookup)) return conventional[lookup]
  return arpabetToHangul(pronunciation) ?? word
}

const wordLetters = "\\p{Script=Latin}\\p{M}\\p{N}"
export const englishWords = new RegExp(
  `['’]cause\\b|[${wordLetters}]+in['’](?![${wordLetters}])|[${wordLetters}]+(?:['’][${wordLetters}]+)*`, "giu",
)

export function englishReading(line: string, dictionary: PronouncingDictionary): string {
  return line.replace(englishWords, (word) => englishWord(word, dictionary))
}
