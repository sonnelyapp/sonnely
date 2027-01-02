import { type Lyrics, timeWords } from "./format"

export type PhraseWord = {
  text: string
  start: number
  end: number
  /** No space before this word */
  joined: boolean
}

/** A few words shown together in the "words" and "float" modes */
export type Phrase = {
  words: PhraseWord[]
  start: number
  /** When its last word ends */
  end: number
  /** Width in ems, to pick a font size that fills the screen */
  width: number
}

/** Widest phrase, in ems. Longer lines are split into even parts */
const MAX_WIDTH = 7.2
/** A rest this long inside a line starts a new phrase */
const REST_SEC = 0.9

const WIDE = /[\u1100-\u11ff\u2e80-\ud7ff\uf900-\ufaff\uff00-\uff60]/

export function textWidth(text: string): number {
  let width = 0
  for (const char of text) width += WIDE.test(char) ? 0.92 : /[ilj.,'’!|]/.test(char) ? 0.28 : /[mwMW]/.test(char) ? 0.86 : 0.57
  return width
}

const spaceBefore = (word: PhraseWord, index: number) => (index === 0 || word.joined ? 0 : 0.26)

function toPhrase(words: PhraseWord[]): Phrase {
  return {
    words,
    start: words[0].start,
    end: words[words.length - 1].end,
    width: words.reduce((sum, word, i) => sum + textWidth(word.text) + spaceBefore(word, i), 0),
  }
}

/** Splits one line into parts of about the same width, so no part is left with a single short word */
function splitLine(words: PhraseWord[], maxWidth: number): Phrase[] {
  const total = toPhrase(words).width
  const target = total / Math.ceil(total / maxWidth)
  const phrases: Phrase[] = []
  let part: PhraseWord[] = []
  let width = 0
  let left = total
  for (const word of words) {
    const own = textWidth(word.text) + spaceBefore(word, part.length)
    const rested = part.length > 0 && word.start - part[part.length - 1].end > REST_SEC
    const full = part.length > 0 && left > target * 0.45 && width + own / 2 > target
    if (rested || full) {
      phrases.push(toPhrase(part))
      part = []
      width = 0
    }
    part.push(word)
    width += own
    left -= own
  }
  if (part.length > 0) phrases.push(toPhrase(part))
  return phrases
}

export function buildPhrases(lines: Lyrics["lines"], songLength: number, maxWidth = MAX_WIDTH): Phrase[] {
  return lines.flatMap((line, i) => {
    if (line.time === null || line.spacer || !line.text) return []
    const words = timeWords(lines, i, songLength).map((word) => ({ ...word, joined: word.joined === true }))
    return words.length > 0 ? splitLine(words, maxWidth) : []
  })
}

/** The last phrase or message that has started, or -1 before the first one */
export function phraseIndexAt(phrases: { start: number }[], t: number): number {
  let low = 0
  let high = phrases.length
  while (low < high) {
    const mid = (low + high) >> 1
    if (phrases[mid].start <= t) low = mid + 1
    else high = mid
  }
  return low - 1
}
