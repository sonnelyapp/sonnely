const CREDIT = /\s*(?:\((?:feat|ft|prod)\b(?:[^()]|\([^()]*\))*\)|\[(?:feat|ft|prod)\b[^\]]*\])/gi

/** Song title without the (feat. …) and (Prod. …) credits, which would fill the whole card */
export function shortTitle(title: string): string {
  return title.replace(CREDIT, "").trim() || title
}

/** Album title without Apple's " - EP" and " - Single" endings */
export function shortAlbum(title: string): string {
  return title.replace(/ - (?:EP|Single)$/, "")
}

/** "이에요" after a final consonant, "예요" after a vowel. Latin letters and digits go by how they are read in Korean */
export function koreanIs(word: string): string {
  const last = word.match(/[\p{L}\p{N}](?=[^\p{L}\p{N}]*$)/u)?.[0] ?? ""
  const code = last.charCodeAt(0) - 0xac00
  const consonant = code >= 0 && code <= 11171 ? code % 28 !== 0 : /[lmn013678]/i.test(last)
  return consonant ? "이에요" : "예요"
}
