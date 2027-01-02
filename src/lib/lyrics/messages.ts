import { type Lyrics, type TimedWord, timeWords } from "./format"
import { textWidth } from "./phrases"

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
/** A singer with at most this many lines in a row says them all from one side */
const SHORT_PART = 3
/** One side says this many lines at most, or less when they are long. Widths are in ems */
const MAX_RUN = 3
const ENOUGH_FOR_TWO = 14
const ENOUGH_FOR_ONE = 26

const QUESTION = /[?？]["'”’)）]*$/

const saidEnough = (lines: number, width: number) =>
  lines >= MAX_RUN || (lines === 2 && width > ENOUGH_FOR_TWO) || (lines === 1 && width > ENOUGH_FOR_ONE)

/**
 * Both sides of the chat always take turns, also when one person sings the whole song: after a pause,
 * after a question, or when one side has said enough. A new singer starts on the other side, and short
 * parts of a duet stay together. Backing vocals answer from the other side.
 */
export function buildMessages(lines: Lyrics["lines"], songLength: number): Message[] {
  const sung = lines.flatMap((line, i) => {
    if (line.time === null || line.spacer || !line.text) return []
    const words = timeWords(lines, i, songLength)
    if (words.length === 0) return []
    return [{ line, words, start: words[0].start, end: words[words.length - 1].end, rested: lines[i - 1]?.spacer === true }]
  })

  // How many lines the singer of each line has in a row
  const main = sung.filter(({ line }) => !line.background)
  const part = new Map<(typeof sung)[number], number>()
  for (let from = 0; from < main.length; ) {
    let to = from + 1
    while (to < main.length && main[to].line.singer === main[from].line.singer) to++
    for (const item of main.slice(from, to)) part.set(item, to - from)
    from = to
  }
  const duet = main.some(({ line }) => line.singer)

  let mine = true
  let run = { lines: 0, width: 0 }
  let before: (typeof sung)[number] | null = null
  let quietSince = 0
  return sung.map((item) => {
    const { line, words, start, end } = item
    const pause = start - quietSince
    quietSince = Math.max(quietSince, end)
    if (line.background) return { words, start, end, mine: !mine }
    if (before) {
      const newSinger = line.singer !== before.line.singer
      const stays = duet && (part.get(item) ?? 0) <= SHORT_PART
      const answered = QUESTION.test(before.line.text) && !QUESTION.test(line.text)
      const turn = item.rested || pause > TURN_SEC || answered || saidEnough(run.lines, run.width)
      if (newSinger || (!stays && turn)) {
        mine = !mine
        run = { lines: 0, width: 0 }
      }
    }
    run = { lines: run.lines + 1, width: run.width + textWidth(line.text) }
    before = item
    return { words, start, end, mine }
  })
}
