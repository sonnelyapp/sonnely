/**
 * 가사 형식.
 * 시간을 맞춘 가사는 줄마다 "[01:23.45]가사" 꼴이에요 (흔히 쓰는 LRC 형식).
 * 시간이 없는 가사는 그냥 줄글이에요.
 */

export type LyricLine = {
  /** 이 줄이 시작하는 시각 (초). 시간을 안 맞춘 가사는 null */
  time: number | null
  text: string
}

export type Lyrics = {
  lines: LyricLine[]
  /** 모든 줄에 시간이 있으면 true */
  synced: boolean
}

const STAMP = /^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]\s?(.*)$/

/** 가사 글을 줄 목록으로. 빈 줄은 빼요 */
export function parseLyrics(raw: string | null | undefined): Lyrics | null {
  if (!raw) return null
  const lines: LyricLine[] = []
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue
    const m = STAMP.exec(line)
    if (m) {
      const frac = m[3] ? Number(m[3]) / 10 ** m[3].length : 0
      const text = m[4].trim()
      if (!text) continue
      lines.push({ time: Number(m[1]) * 60 + Number(m[2]) + frac, text })
    } else {
      lines.push({ time: null, text: line })
    }
  }
  if (lines.length === 0) return null
  const synced = lines.every((l) => l.time !== null)
  // 시간이 일부만 있으면 줄글로 다뤄요
  return { lines: synced ? lines : lines.map((l) => ({ time: null, text: l.text })), synced }
}

/** 지금 재생 위치에서 부르고 있는 줄 번호. 첫 줄 전이면 -1 */
export function activeLineIndex(lines: LyricLine[], position: number): number {
  // 화면 반응이 조금 늦게 느껴져서 살짝 앞당겨요
  const t = position + 0.15
  let found = -1
  for (let i = 0; i < lines.length; i++) {
    const time = lines[i].time
    if (time === null || time > t) break
    found = i
  }
  return found
}

/** 지금 줄을 얼마나 불렀는지 (0~1). 노래방처럼 글자에 색을 채울 때 써요 */
export function lineProgress(lines: LyricLine[], index: number, position: number, duration: number): number {
  const start = lines[index]?.time
  if (start === null || start === undefined) return 0
  const end = lines[index + 1]?.time ?? Math.min(duration, start + 6)
  if (end <= start) return 1
  return Math.min(1, Math.max(0, (position - start) / (end - start)))
}
