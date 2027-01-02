/**
 * 가사 형식.
 * 시간을 맞춘 가사는 줄마다 "[01:23.45]가사" 꼴이에요 (흔히 쓰는 LRC 형식).
 * 단어마다 시간이 있는 가사는 "[01:23.45]<01:23.45>새빨간 <01:24.10>니 입술" 꼴이에요 (확장 LRC).
 * 시간이 없는 가사는 그냥 줄글이에요.
 */

type LyricLine = {
  /** 이 줄이 시작하는 시각 (초). 시간을 안 맞춘 가사는 null */
  time: number | null
  text: string
  /** 괄호로 감싼 코러스·추임새 줄. 작게 보여줘요 */
  background?: boolean
  /**
   * 빈 줄·간주 구간.
   * LRC의 `[01:23.00]`(글자 없음)이나 절 사이 공백을 여백으로 남겨 둬요
   */
  spacer?: boolean
  /** Who sings this line. Only in Apple lyrics with more than one singer */
  singer?: string
  /** 단어마다 시간이 있으면 (확장 LRC) */
  stamps?: { time: number; text: string }[]
}

/** 가사를 어디서 찾았는지 (가사 아래 출처 표시) */
type LyricsSource = "apple" | "lrclib"

export type Lyrics = {
  lines: LyricLine[]
  /** 모든 줄에 시간이 있으면 true */
  synced: boolean
  source?: LyricsSource
}

/** 부를 시간을 정한 단어. 노래방처럼 단어마다 색을 채워요 */
export type TimedWord = {
  text: string
  start: number
  end: number
  /** No space before this word, as in Japanese and Chinese */
  joined?: boolean
}

const STAMP = /^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]\s?/
const LEADING_STAMP = /^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]\s*/
const WORD_STAMP = /<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>/g
/** LRC ID tags such as [ar:Artist] or [offset:+500] describe the file and are not lyric text */
const ID_TAG = /^\[(?:ti|ar|al|au|lr|by|length|offset|re|tool|ve|#):[^\]]*\]$/i

function seconds(min: string, sec: string, frac: string | undefined): number {
  return Number(min) * 60 + Number(sec) + (frac ? Number(frac) / 10 ** frac.length : 0)
}

/** 보이지 않는 문자·이상한 공백을 정리해요 */
function cleanText(raw: string): string {
  return raw
    .replace(/[\u200b\u200c\u200d\ufeff]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t\f\v]+/g, " ")
    .trim()
}

/** "<00:12.00>새빨간 <00:12.50>니" → 단어별 시간. 없으면 undefined */
function parseWordStamps(text: string): { text: string; stamps?: LyricLine["stamps"] } {
  if (!WORD_STAMP.test(text)) return { text: cleanText(text) }
  WORD_STAMP.lastIndex = 0
  const stamps: { time: number; text: string }[] = []
  const parts = text.split(WORD_STAMP)
  // split 결과: [앞글, 분, 초, 소수, 글, 분, 초, 소수, 글, ...]
  for (let i = 1; i + 3 < parts.length; i += 4) {
    const word = cleanText(parts[i + 3] ?? "")
    if (word) stamps.push({ time: seconds(parts[i], parts[i + 1], parts[i + 2]), text: word })
  }
  const plain = cleanText(text.replace(WORD_STAMP, ""))
  return stamps.length > 0 ? { text: plain, stamps } : { text: plain }
}

/** "(새빨간 니 입술)"처럼 줄 전체가 괄호면 코러스 줄이에요 */
function splitBackground(text: string): { text: string; background?: boolean } {
  const m = /^[(（](.+)[)）]$/.exec(text)
  return m ? { text: cleanText(m[1]), background: true } : { text }
}

function pushSpacer(lines: LyricLine[], time: number | null) {
  // 연속 공백은 하나로 합쳐요
  const last = lines[lines.length - 1]
  if (last?.spacer) {
    if (time !== null && (last.time === null || time > last.time)) last.time = time
    return
  }
  lines.push({ time, text: "", spacer: true })
}

/** 가사 글을 줄 목록으로. 빈 줄·간주 타임스탬프는 여백(spacer)으로 남겨 둬요 */
export function parseLyrics(raw: string | null | undefined): Lyrics | null {
  if (!raw) return null
  const lines: LyricLine[] = []
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = cleanText(rawLine)
    if (!line) {
      pushSpacer(lines, null)
      continue
    }
    if (ID_TAG.test(line)) continue
    const m = STAMP.exec(line)
    if (m) {
      // "[00:21.10][00:45.10]Chorus" repeats the same text at every listed time
      const times = [seconds(m[1], m[2], m[3])]
      let rest = line.slice(m[0].length)
      for (let next = LEADING_STAMP.exec(rest); next; next = LEADING_STAMP.exec(rest)) {
        times.push(seconds(next[1], next[2], next[3]))
        rest = rest.slice(next[0].length)
      }
      const { text, stamps } = parseWordStamps(rest)
      for (const [k, time] of times.entries()) {
        if (!text) {
          // [01:23.00] 만 있는 줄 = 간주·절 사이 쉼
          pushSpacer(lines, time)
          continue
        }
        // Word times belong to the first occurrence only
        const wordStamps = k === 0 ? stamps : undefined
        lines.push({ time, ...splitBackground(text), ...(wordStamps && { stamps: wordStamps.map((s) => ({ ...s })) }) })
      }
    } else {
      lines.push({ time: null, ...splitBackground(line) })
    }
  }
  // 맨 앞·맨 뒤 여백은 화면만 비우니 빼요
  while (lines[0]?.spacer) lines.shift()
  while (lines[lines.length - 1]?.spacer) lines.pop()
  if (lines.length === 0) return null
  // A blank line without a timestamp must not turn timed lyrics into plain text.
  // It takes the next line's time so the previous lyric stays active until then.
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    if (!line.spacer || line.time !== null) continue
    const next = lines[i + 1]
    if (next && !next.spacer && next.time !== null) line.time = next.time
  }
  const synced = lines.every((l) => l.time !== null)
  // The active line lookup stops at the first later timestamp, so times must increase
  if (synced) lines.sort((a, b) => (a.time ?? 0) - (b.time ?? 0))
  // 시간이 일부만 있으면 줄글로 다뤄요 (여백은 유지)
  return {
    lines: synced
      ? lines
      : lines.map((l) =>
          l.spacer
            ? { time: null, text: "", spacer: true }
            : { time: null, text: l.text, background: l.background }
        ),
    synced,
  }
}

/** 지금 재생 위치에서 부르고 있는 줄 번호. 첫 줄 전이면 -1 */
export function activeLineIndex(lines: LyricLine[], position: number): number {
  // 눈이 따라가기 편하게 아주 살짝만 앞당겨요
  const t = position + 0.05
  let found = -1
  for (let i = 0; i < lines.length; i++) {
    const time = lines[i].time
    if (time === null || time > t) break
    found = i
  }
  return found
}

/** 한글·한자·가나는 한 글자가 한 음절, 영어는 두세 글자가 한 음절쯤이에요 */
const SYLLABIC = /[ᄀ-ᇿ぀-ヿ㄰-㆏㐀-鿿가-힯]/
const LETTER = /[\p{L}\p{N}]/u

function weightOf(word: string): number {
  let w = 0
  for (const ch of word) w += SYLLABIC.test(ch) ? 1 : LETTER.test(ch) ? 0.4 : 0.05
  return Math.max(w, 0.3)
}

const UNSPACED = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u
const HANGUL = /\p{Script=Hangul}/u
/** Particles, endings and closing punctuation should not start a new row */
const TRAILING = /^(?:[\p{Script=Hiragana}ー]{1,2}|[^\p{L}\p{N}「『（(【〈《]+)$/u
const OPENING = /[「『（(【〈《]$/

let segmenter: Intl.Segmenter | null | undefined

/** Split Japanese or Chinese text, which has no spaces, into phrases that can wrap. Other text stays whole. */
export function splitUnspaced(text: string): string[] {
  if (!UNSPACED.test(text) || HANGUL.test(text)) return [text]
  segmenter ??= typeof Intl.Segmenter === "function" ? new Intl.Segmenter("ja", { granularity: "word" }) : null
  if (!segmenter) return [text]
  const parts: string[] = []
  for (const { segment } of segmenter.segment(text)) {
    const last = parts.length - 1
    if (last >= 0 && (TRAILING.test(segment) || OPENING.test(parts[last]))) parts[last] += segment
    else parts.push(segment)
  }
  return parts
}

/**
 * 한 음절을 가장 느리게 부르는 시간.
 * 줄 사이가 이보다 길면 간주나 길게 끄는 음이라 보고, 그 전에 다 부른 것으로 쳐요
 */
const MAX_SEC_PER_SYLLABLE = 0.6

/**
 * 줄 안의 단어마다 부를 시간을 정해요.
 * 단어별 시간이 있으면 그대로 쓰고, 없으면 다음 줄이 시작하기 전까지를 글자 수에 맞춰 나눠요.
 * 줄과 다음 줄 사이가 아주 길면(간주) 음절당 0.6초까지만 부르고 끝난 것으로 봐요.
 */
export function timeWords(lines: LyricLine[], index: number, songLength: number): TimedWord[] {
  return wordTimes(lines, index, songLength).flatMap((word) => {
    const parts = splitUnspaced(word.text)
    if (parts.length < 2) return [word]
    const weights = parts.map(weightOf)
    const total = weights.reduce((a, b) => a + b, 0)
    let t = word.start
    return parts.map((text, i) => {
      const start = t
      t = i === parts.length - 1 ? word.end : t + ((word.end - word.start) * weights[i]) / total
      const joined = i > 0 || word.joined
      return { text, start, end: t, ...(joined && { joined }) }
    })
  })
}

function wordTimes(lines: LyricLine[], index: number, songLength: number): TimedWord[] {
  const line = lines[index]
  if (!line || line.time === null || line.spacer || !line.text) return []
  const start = line.time
  // 다음 ‘글자 있는 줄’까지. 여백 줄은 건너뛰면 간주가 너무 길게 잡혀요 → 바로 다음 줄 시각을 써요
  const nextLine = lines[index + 1]?.time
  const next = nextLine ?? (songLength > start ? Math.min(songLength, start + 10) : start + 6)
  const available = Math.max(0.3, next - start)

  if (line.stamps && line.stamps.length > 0) {
    let pos = 0
    return line.stamps.map((s, i) => {
      const joined = i > 0 && UNSPACED.test(s.text) && line.text.startsWith(s.text, pos)
      const at = line.text.indexOf(s.text, pos)
      if (at >= 0) pos = at + s.text.length
      return {
        text: s.text,
        start: s.time,
        end: line.stamps?.[i + 1]?.time ?? Math.min(next, s.time + 1.5),
        ...(joined && { joined }),
      }
    })
  }

  const parts = line.text.split(/\s+/).filter(Boolean)
  const weights = parts.map(weightOf)
  const total = weights.reduce((a, b) => a + b, 0)
  const singing = Math.min(available * 0.9, Math.max(0.8, total * MAX_SEC_PER_SYLLABLE))
  let t = start
  return parts.map((text, i) => {
    const d = (singing * weights[i]) / total
    const word = { text, start: t, end: t + d }
    t += d
    return word
  })
}
