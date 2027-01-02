/**
 * Apple Music 가사(TTML)를 가사 화면 형식으로 바꿔요.
 *
 * Apple 가사는 XML이에요. 줄은 <p begin end>, 단어는 <span begin end> 이고,
 * itunes:timing 이 "Word"면 단어마다, "Line"이면 줄마다, "None"이면 시간이 없어요.
 * 한 단어가 음절로 나뉘면 span 사이에 공백이 없어요 (<span>beau</span><span>tiful</span>) → 한 단어로 합쳐요.
 * 코러스·추임새는 <span ttm:role="x-bg"> 로 줄 안에 들어 있어요 → 바로 아래 작은 줄로 떼요.
 * 줄 사이가 INTERLUDE_SEC 넘게 비면 간주로 보고 여백 줄을 넣어요 (점 세 개가 차올라요).
 * 시간이 없는 가사는 절(<div>) 사이에 여백 줄을 넣어요.
 *
 * 브라우저 DOMParser 없이도 (테스트) 돌게 태그를 직접 읽어요. Apple TTML은 단순해서 이 정도면 돼요.
 */

import type { Lyrics } from "./format"

type LyricLine = Lyrics["lines"][number]

/** 이만큼 비면 간주. 짧은 숨 고르기마다 점이 뜨면 지금 줄이 깜빡여요 */
const INTERLUDE_SEC = 4
type Stamp = { time: number; text: string }

/** "12.345" · "1:02.345" · "1:02:03.4" · "12.3s" → 초 */
export function ttmlSeconds(value: string | undefined): number | null {
  if (!value) return null
  const parts = value.trim().replace(/s$/, "").split(":")
  if (parts.length > 3 || parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null
  return parts.reduce((total, p) => total * 60 + Number(p), 0)
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }

function decode(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const n = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1))
      // fromCodePoint throws on values outside Unicode, which would drop the whole lyrics
      const valid = Number.isInteger(n) && n >= 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff)
      return valid ? String.fromCodePoint(n) : whole
    }
    return ENTITIES[code.toLowerCase()] ?? whole
  })
}

function attr(attrs: string, name: string): string | undefined {
  const m = new RegExp(`(?:^|\\s)${name.replace(":", "\\:")}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(attrs)
  return m ? decode(m[1] ?? m[2] ?? "") : undefined
}

/** 줄 하나를 읽는 동안 모으는 것 */
type Draft = {
  begin: number | null
  end: number | null
  singer: string | undefined
  /** 주 보컬: 글자 조각 (공백 포함 그대로) */
  main: { text: string; time: number | null }[]
  /** 코러스: 같은 꼴 */
  bg: { text: string; time: number | null }[]
}

const clean = (text: string) => text.replace(/\s+/g, " ").trim()

/** 조각들을 단어로 합쳐요. 공백 없이 붙은 조각(음절)은 앞 단어에 붙여요 */
function toWords(pieces: Draft["main"]): { text: string; stamps?: Stamp[] } {
  const text = clean(pieces.map((p) => p.text).join(""))
  const stamps: Stamp[] = []
  let glue = false
  for (const piece of pieces) {
    const raw = piece.text
    if (!raw.trim()) {
      glue = false
      continue
    }
    const startsWithSpace = /^\s/.test(raw)
    const word = clean(raw)
    const last = stamps[stamps.length - 1]
    if (glue && !startsWithSpace && last) last.text += word
    else if (piece.time !== null) stamps.push({ time: piece.time, text: word })
    else if (last) last.text += ` ${word}`
    glue = !/\s$/.test(raw)
  }
  // 단어 시간이 하나라도 빠지면 줄 시간만 써요
  const timed = stamps.length > 0 && stamps.map((s) => s.text).join(" ") === text
  return timed ? { text, stamps } : { text }
}

function stripParens(text: string): string {
  const m = /^[(（](.+)[)）]$/.exec(text)
  return m ? m[1]!.trim() : text
}

/** TTML 글 → 가사. 줄이 하나도 없으면 null */
export function parseTtml(ttml: string | null | undefined): Lyrics | null {
  if (!ttml) return null
  const lines: LyricLine[] = []
  // Lines sung together belong to no one
  const groups = new Set<string | undefined>()
  for (const [, attrs] of ttml.matchAll(/<ttm:agent\b([^>]*)>/g)) {
    if (attr(attrs, "type") === "group") groups.add(attr(attrs, "xml:id"))
  }
  const pushSpacer = (time: number | null) => {
    const last = lines[lines.length - 1]
    if (!last || last.spacer) return
    lines.push({ time, text: "", spacer: true })
  }

  let draft: Draft | null = null
  /** 지금 열린 span 들 (바깥 → 안). bg = 코러스 span 안인지 */
  const spans: { begin: number | null; bg: boolean }[] = []
  let lastEnd: number | null = null
  let inBody = false
  let inHead = false
  let newSection = false

  const finishLine = () => {
    if (!draft) return
    const main = toWords(draft.main)
    const singer = draft.singer && !groups.has(draft.singer) ? { singer: draft.singer } : undefined
    if (main.text) {
      lines.push({ time: draft.begin, text: main.text, ...singer, ...(main.stamps && { stamps: main.stamps }) })
    }
    const bg = toWords(draft.bg)
    if (bg.text) {
      const first = bg.stamps?.[0]?.time ?? draft.begin
      const text = stripParens(bg.text)
      const stamps = bg.stamps?.map((s, i, all) => ({
        time: s.time,
        text: i === 0 ? s.text.replace(/^[(（]/, "") : i === all.length - 1 ? s.text.replace(/[)）]$/, "") : s.text,
      }))
      lines.push({ time: first, text, background: true, ...singer, ...(stamps && { stamps }) })
    }
    if (draft.end !== null) lastEnd = draft.end
    draft = null
  }

  const TOKEN =
    /<(\/?)([\w:-]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<\?[^>]*\?>|<!--[\s\S]*?-->|([^<]+)/g
  for (const m of ttml.matchAll(TOKEN)) {
    const [, closing, rawName, attrs = "", selfClosing, text] = m
    if (text !== undefined) {
      if (!draft || !inBody || inHead) continue
      const span = spans[spans.length - 1]
      const piece = { text: decode(text), time: span?.begin ?? null }
      if (spans.some((s) => s.bg)) draft.bg.push(piece)
      else draft.main.push(piece)
      continue
    }
    if (!rawName) continue
    const name = rawName.replace(/^.*:/, "").toLowerCase()
    if (name === "head") inHead = !closing && !selfClosing
    if (name === "body") inBody = !closing && !selfClosing
    if (!inBody || inHead) continue

    if (name === "div" && !closing) newSection = true
    if (name === "p") {
      if (closing) finishLine()
      else {
        finishLine()
        const begin = ttmlSeconds(attr(attrs, "begin"))
        if (begin === null ? newSection : lastEnd !== null && begin - lastEnd >= INTERLUDE_SEC) pushSpacer(begin === null ? null : lastEnd)
        newSection = false
        draft = { begin, end: ttmlSeconds(attr(attrs, "end")), singer: attr(attrs, "ttm:agent"), main: [], bg: [] }
        if (selfClosing) finishLine()
      }
    }
    if (name === "span" && draft) {
      if (closing) spans.pop()
      else if (!selfClosing) {
        const parentBg = spans.some((s) => s.bg)
        spans.push({ begin: ttmlSeconds(attr(attrs, "begin")), bg: parentBg || attr(attrs, "ttm:role") === "x-bg" })
      }
    }
    if (name === "br" && draft) {
      draft.main.push({ text: " ", time: null })
    }
  }
  finishLine()
  if (new Set(lines.flatMap((l) => l.singer ?? [])).size < 2) for (const line of lines) delete line.singer

  // 코러스 줄은 줄 안에서 늦게 시작해요. 두 사람이 겹쳐 부르면 다음 줄보다 늦을 수 있어서,
  // 시각이 거꾸로 가지 않게 다음 줄 시각까지만 둬요 (지금 줄 찾기는 시각이 커지는 순서를 믿어요)
  for (let i = lines.length - 2; i >= 0; i--) {
    const line = lines[i]!
    const next = lines[i + 1]!.time
    if (line.background && line.time !== null && next !== null && line.time > next) line.time = next
  }
  while (lines[0]?.spacer) lines.shift()
  while (lines[lines.length - 1]?.spacer) lines.pop()
  if (lines.length === 0) return null
  const synced = lines.every((l) => l.time !== null)
  // The active line lookup stops at the first later timestamp, so times must increase
  if (synced) lines.sort((a, b) => (a.time ?? 0) - (b.time ?? 0))
  return {
    lines: synced
      ? lines
      : lines.map((l) =>
          l.spacer ? { time: null, text: "", spacer: true } : { time: null, text: l.text, background: l.background }
        ),
    synced,
  }
}
