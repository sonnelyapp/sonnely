import { type Lyrics, type TimedWord, timeWords } from "./format"

/** One lyric line as a chat bubble */
export type Message = {
  words: TimedWord[]
  start: number
  /** When its last word ends */
  end: number
  /** On the right, as if the listener sent it */
  mine: boolean
}

/** A pause this long hands the chat to the other side */
const TURN_SEC = 1.6
/** One side never sends more lines than this in a row */
const MAX_RUN = 2
/** Below this share, the second singer has too few lines to make a chat out of */
const MIN_SHARE = 0.15

const QUESTION = /[?？]["'”’)）]*$/

/**
 * Duets put each singer on their own side. Most songs have one singer, so there the sides take turns:
 * after a pause, after two lines, or after a question. Backing vocals always answer from the other side.
 */
export function buildMessages(lines: Lyrics["lines"], songLength: number): Message[] {
  const sung = lines.flatMap((line, i) => {
    if (line.time === null || line.spacer || !line.text) return []
    const words = timeWords(lines, i, songLength)
    if (words.length === 0) return []
    return [{ line, words, start: words[0].start, end: words[words.length - 1].end, rested: lines[i - 1]?.spacer === true }]
  })
  const named = sung.filter(({ line }) => line.singer && !line.background)
  const lead = named[0]?.line.singer
  const duet = named.filter(({ line }) => line.singer !== lead).length > named.length * MIN_SHARE

  let mine = true
  let run = 0
  let before: (typeof sung)[number] | null = null
  let quietSince = 0
  return sung.map((item) => {
    const { line, words, start, end } = item
    const pause = start - quietSince
    quietSince = Math.max(quietSince, end)
    if (line.background) return { words, start, end, mine: !mine }
    if (duet) {
      if (line.singer) mine = line.singer === lead
    } else if (before) {
      const answered = QUESTION.test(before.line.text) && !QUESTION.test(line.text)
      if (item.rested || pause > TURN_SEC || run >= MAX_RUN || answered) {
        mine = !mine
        run = 0
      }
    }
    run++
    before = item
    return { words, start, end, mine }
  })
}
