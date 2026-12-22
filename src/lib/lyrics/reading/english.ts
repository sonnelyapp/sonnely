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
const conventional: Record<string, string> = {
  beautiful: "뷰티풀", forever: "포에버", and: "앤드", on: "온", for: "포", your: "유어", "you're": "유어",
  yeah: "예", what: "왓", without: "위다웃", goodbye: "굿바이", diamonds: "다이아몬즈", tomorrow: "투모로우",
  yours: "유어즈", yourself: "유어셀프", anyone: "애니원", anybody: "애니바디", shall: "셸",
  minute: "미닛", from: "프롬", of: "오브", before: "비포", forget: "포겟", stop: "스톱",
  live: "리브", tears: "티어즈", soul: "소울", wind: "윈드", real: "리얼", good: "굿", hello: "헬로",
  clock: "클록", promise: "프로미스", promises: "프로미시즈", promised: "프로미스드",
  falling: "폴링", angel: "엔젤", angels: "엔젤스", devil: "데블", paradise: "파라다이스",
  memory: "메모리", memories: "메모리즈", melody: "멜로디", "what's": "왓츠", neon: "네온",
  secret: "시크릿", secrets: "시크릿츠", mountain: "마운틴", fantasy: "판타지", destiny: "데스티니",
}

function epenthetic(phone: string): string {
  if (phone === "SH" || phone === "ZH") return syllable(consonants[phone], "ㅣ")
  if (phone === "CH" || phone === "JH") return syllable(consonants[phone], "ㅣ")
  return syllable(consonants[phone], "ㅡ")
}

/** Render ARPAbet syllables with Korean loanword-style clusters and codas. */
export function arpabetToHangul(pronunciation: string, spelling = ""): string | null {
  const stressed = pronunciation.trim().split(/\s+/)
  const phones = stressed.map((phone) => phone.replace(/[012]$/, ""))
  if (phones.some((phone) => !Object.hasOwn(vowels, phone) && !Object.hasOwn(consonants, phone))) return null
  // The plural after S, Z, SH, CH and J sounds like 이즈: chances is 챈시즈.
  const plural = phones.length - 2
  if (plural > 0 && phones[plural + 1] === "Z" && phones[plural] === "AH" && spelling.endsWith("es")
    && ["S", "Z", "SH", "ZH", "CH", "JH"].includes(phones[plural - 1])) phones[plural] = "IH"
  for (let i = phones.length - 2; i >= 0; i--) {
    if (phones[i] === "AW" && phones[i + 1] === "ER") {
      phones[i] = "AA"
      phones.splice(i + 1, 0, "W")
      stressed.splice(i + 1, 0, "W")
    }
  }
  for (let i = phones.length - 2; i >= 0; i--) {
    if (phones[i] === "ER" && Object.hasOwn(vowels, phones[i + 1])) {
      phones[i] = "AH"
      phones.splice(i + 1, 0, "R")
      stressed.splice(i + 1, 0, "R")
    }
  }
  if (spelling.startsWith("to") && stressed[0] === "T" && stressed[1] === "AH0") phones[1] = "UW"
  let result = ""
  let index = 0
  while (index < phones.length) {
    const onset: string[] = []
    while (index < phones.length && !(phones[index] in vowels)) onset.push(phones[index++])
    if (index === phones.length) {
      for (const phone of onset) result += epenthetic(phone)
      break
    }
    const vowelIndex = index
    const vowelPhone = phones[index++]
    let vowel = vowels[vowelPhone]
    const tail = phones.slice(index).join(" ")
    if (["AH0", "IH0"].includes(stressed[vowelIndex]) && (
      (/le(?:s|'s)?$/.test(spelling) && /^L(?: Z| S)?$/.test(tail))
      || (/en(?:s|'s)?$/.test(spelling) && /^N(?: Z| S)?$/.test(tail))
      || (spelling.endsWith("'ve") && tail === "V")
      || (spelling.endsWith("n't") && tail === "N T")
    )) vowel = "ㅡ"
    const glide = onset.at(-1)
    if (glide === "Y" || glide === "W") {
      onset.pop()
      if (glide === "W" && onset.length && !["K", "G"].includes(onset.at(-1)!)) {
        for (const phone of onset.splice(0)) result += epenthetic(phone)
      }
      const glides: Record<string, string> = glide === "Y"
        ? { "ㅏ": "ㅑ", "ㅐ": "ㅒ", "ㅓ": "ㅕ", "ㅔ": "ㅖ", "ㅗ": "ㅛ", "ㅜ": "ㅠ" }
        : { "ㅏ": "ㅝ", "ㅐ": "ㅙ", "ㅓ": "ㅝ", "ㅔ": "ㅞ", "ㅗ": "ㅝ", "ㅜ": "ㅜ", "ㅣ": "ㅟ" }
      vowel = glides[vowel] ?? vowel
      if (glide === "W" && ["AY", "AW"].includes(vowelPhone)) vowel = "ㅘ"
    }
    const initial = onset.pop()
    for (const phone of onset) result += epenthetic(phone)
    if (initial === "L" && onset.length) result = addFinal(result, "ㄹ")
    if ((initial === "SH" || initial === "ZH") && vowel !== "ㅣ") {
      vowel = ({ "ㅏ": "ㅑ", "ㅐ": "ㅒ", "ㅓ": "ㅕ", "ㅗ": "ㅛ", "ㅜ": "ㅠ", "ㅔ": "ㅖ" } as Record<string, string>)[vowel] ?? vowel
    }
    if (initial === "SH" && vowelPhone === "IY") vowel = "ㅟ"
    result += syllable(initial ? consonants[initial] : "ㅇ", vowel)
    if (vowelPhone === "AY" || vowelPhone === "EY" || vowelPhone === "OY") result += "이"
    if (vowelPhone === "AW") result += "우"

    const end = phones.findIndex((phone, i) => i >= index && phone in vowels)
    const consonantEnd = end === -1 ? phones.length : end
    let codaEnd = consonantEnd
    // NG never starts a syllable: singing is 싱잉, not 시잉.
    if (end !== -1 && codaEnd > index && phones[codaEnd - 1] !== "NG") {
      codaEnd--
      if (codaEnd > index && (phones[codaEnd] === "Y"
        || (phones[codaEnd] === "W" && !["M", "N", "L", "R"].includes(phones[codaEnd - 1])))) codaEnd--
    }
    // An intervocalic L is written on both sides, as in Korean loanwords.
    if (end !== -1 && codaEnd === index && phones[codaEnd] === "L") result = addFinal(result, "ㄹ")
    const codaStart = index
    while (index < codaEnd) {
      const phone = phones[index++]
      if (phone === "T" && phones[index] === "S" && index + 1 === phones.length) {
        if (index - 1 === codaStart && ["AA", "AE", "AH", "EH", "IH", "UH"].includes(vowelPhone)) {
          result = addFinal(result, "ㅅ")
        }
        result += "츠"
        index++
        continue
      }
      if (phone === "T" && vowelPhone === "AW" && index - 1 === codaStart) {
        result = addFinal(result, "ㅅ")
        continue
      }
      if (phone === "P" && vowelPhone === "IY" && index === phones.length) {
        result = addFinal(result, "ㅂ")
        continue
      }
      if (phone === "D" && phones[index] === "Z" && index + 1 === phones.length) continue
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
  return arpabetToHangul(pronunciation, lookup) ?? word
}

const wordLetters = "\\p{Script=Latin}\\p{M}\\p{N}"
export const englishWords = new RegExp(
  `['’]cause\\b|[${wordLetters}]+in['’](?![${wordLetters}])|[${wordLetters}]+(?:['’][${wordLetters}]+)*`, "giu",
)

export function englishReading(line: string, dictionary: PronouncingDictionary): string {
  return line.replace(englishWords, (word) => englishWord(word, dictionary))
}
