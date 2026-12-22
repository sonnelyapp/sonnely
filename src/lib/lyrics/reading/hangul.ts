const initials = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"
const vowels = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"
const finals = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"]

export function syllable(initial: string, vowel: string): string {
  return String.fromCharCode(0xac00 + (initials.indexOf(initial) * 21 + vowels.indexOf(vowel)) * 28)
}

export function addFinal(text: string, final: string): string {
  const code = text.charCodeAt(text.length - 1) - 0xac00
  if (code < 0 || code >= 11172 || code % 28 !== 0) return text + syllable(final, "ㅡ")
  return text.slice(0, -1) + String.fromCharCode(code + 0xac00 + finals.indexOf(final))
}

export function lastVowel(text: string): string {
  const code = text.charCodeAt(text.length - 1) - 0xac00
  if (code < 0 || code >= 11172) return ""
  const vowel = vowels[Math.floor(code / 28) % 21]
  const plain: Record<string, string> = {
    "ㅑ": "ㅏ", "ㅕ": "ㅓ", "ㅛ": "ㅗ", "ㅠ": "ㅜ", "ㅘ": "ㅏ", "ㅝ": "ㅓ", "ㅟ": "ㅣ",
  }
  return syllable("ㅇ", plain[vowel] ?? vowel)
}
