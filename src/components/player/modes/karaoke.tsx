"use client"

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react"

import { CoverArt } from "@/components/cover-art"
import { useT } from "@/lib/i18n/locale"
import { type Lyrics, type TimedWord, activeLineIndex, timeWords } from "@/lib/lyrics/format"
import { cn } from "@/lib/utils"
import { useLyricsDelay } from "../lyrics-delay"
import { Controls, TrackInfo } from "../now-playing-parts"
import { usePlayer } from "../player-provider"
import { useCoverColors } from "../use-cover-colors"
import type { ModeProps } from "./types"
import styles from "./karaoke.module.css"

/** 이보다 긴 반주·간주면 점 세 개로 남은 시간을 보여 줘요 */
const GAP_DOTS_SEC = 2.2

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

type SlotKind = "empty" | "lyric" | "dots"

type Slot = {
  kind: SlotKind
  index: number
  singing: boolean
}

/** 글자가 있는 첫 가사 시각. 인트로 반주 길이를 재요 */
function firstLyricTime(lines: Lyrics["lines"]): number | null {
  for (const line of lines) {
    if (line.time !== null && !line.spacer && line.text) return line.time
  }
  return null
}

/** 이 줄 다음에 부를 가사. 간주 여백은 건너뛰어요 */
function nextLyricIndex(lines: Lyrics["lines"], from: number): number {
  for (let i = from + 1; i < lines.length; i++) {
    const line = lines[i]
    if (!line.spacer && line.text) return i
  }
  return -1
}

function firstLyricIndex(lines: Lyrics["lines"]): number {
  return nextLyricIndex(lines, -1)
}

/** 단어 하나를 얼마나 불렀는지 → 0~100% */
function fillPercent(word: TimedWord, t: number): string {
  const p = clamp01((t - word.start) / Math.max(0.05, word.end - word.start))
  return `${(p * 100).toFixed(1)}%`
}

function lastWordEnd(words: TimedWord[]): number | null {
  if (words.length === 0) return null
  return words[words.length - 1]?.end ?? null
}

/** 가사를 다 부른 뒤 다음 줄까지 길게 비면 간주 점으로 바꿔요 */
function longGapAfter(
  lines: Lyrics["lines"],
  index: number,
  words: TimedWord[],
  t: number,
  songLength: number
): { from: number; until: number } | null {
  const line = lines[index]
  if (!line || line.time === null) return null
  const nextTime = lines[index + 1]?.time ?? (songLength > line.time ? songLength : line.time)
  const sungUntil = lastWordEnd(words) ?? line.time
  if (nextTime - sungUntil < GAP_DOTS_SEC) return null
  if (t < sungUntil) return null
  return { from: sungUntil, until: Math.max(sungUntil + 0.2, nextTime - 0.15) }
}

/**
 * 노래방 TV처럼 위·아래 칸을 번갈아 불러요.
 * 짝수 줄은 위가 노래, 홀수 줄은 아래가 노래이고, 끝난 칸은 그다음 가사로 바뀌어요.
 */
function karaokeSlots(
  lines: Lyrics["lines"],
  active: number,
  gapDots: boolean
): { top: Slot; bottom: Slot } {
  const first = firstLyricIndex(lines)
  const second = first >= 0 ? nextLyricIndex(lines, first) : -1

  if (active < 0) {
    // 긴 인트로만 점을 띄우고, 짧으면 첫 두 줄을 미리 보여 줘요
    if (gapDots) {
      return {
        top: { kind: first >= 0 ? "dots" : "empty", index: -1, singing: true },
        bottom:
          first >= 0 ? { kind: "lyric", index: first, singing: false } : { kind: "empty", index: -1, singing: false },
      }
    }
    return {
      top: first >= 0 ? { kind: "lyric", index: first, singing: false } : { kind: "empty", index: -1, singing: false },
      bottom:
        second >= 0 ? { kind: "lyric", index: second, singing: false } : { kind: "empty", index: -1, singing: false },
    }
  }

  const current = lines[active]
  const next = nextLyricIndex(lines, active)
  const sung: Slot =
    gapDots || current?.spacer || !current?.text
      ? { kind: "dots", index: active, singing: true }
      : { kind: "lyric", index: active, singing: true }
  const wait: Slot =
    next >= 0 ? { kind: "lyric", index: next, singing: false } : { kind: "empty", index: -1, singing: false }

  // 첫 가사 전이 아니라, 줄 번호가 짝수면 위 칸이 지금 노래예요
  if (active % 2 === 0) return { top: sung, bottom: wait }
  return { top: wait, bottom: sung }
}

function paintWords(root: HTMLElement | null, words: TimedWord[], t: number) {
  if (!root || words.length === 0) return
  const spans = root.querySelectorAll<HTMLElement>("[data-w]")
  spans.forEach((span, i) => {
    const word = words[i]
    if (!word) return
    span.style.setProperty("--fill", fillPercent(word, t))
  })
}

/** 점 세 개가 남은 시간에 맞춰 하나씩 작아지며 사라져요 */
function paintDots(root: HTMLElement | null, from: number, until: number, t: number, reduce: boolean) {
  if (!root || until <= from) return
  const group = root.querySelector<HTMLElement>("[data-dots]")
  if (!group) return
  const progress = clamp01((t - from) / (until - from))
  if (reduce) {
    group.style.transform = "none"
    group.querySelectorAll<HTMLElement>("[data-dot]").forEach((dot, k) => {
      const gone = progress >= (k + 1) / 3
      dot.style.opacity = gone ? "0.18" : "1"
      dot.style.transform = "none"
    })
    return
  }
  group.style.transform = `scale(${(1 - progress * 0.42).toFixed(3)})`
  group.querySelectorAll<HTMLElement>("[data-dot]").forEach((dot, k) => {
    const local = clamp01(progress * 3 - k)
    dot.style.opacity = String(1 - local * 0.92)
    dot.style.transform = `scale(${(1 - local * 0.72).toFixed(3)})`
  })
}

function useKaraokeClock(
  boxRef: RefObject<HTMLDivElement | null>,
  lines: Lyrics["lines"],
  synced: boolean,
  readTime: () => number,
  roughPosition: number,
  playing: boolean,
  delay: number,
  songLength: number,
  startAt: number | null
): { active: number; gapDots: boolean } {
  const [active, setActive] = useState(-1)
  const [gapDots, setGapDots] = useState(false)
  const readTimeRef = useRef(readTime)
  const delayRef = useRef(delay)
  const linesRef = useRef(lines)
  const songLengthRef = useRef(songLength)
  const startAtRef = useRef(startAt)
  const activeRef = useRef(active)
  const gapRef = useRef(gapDots)
  const wordsRef = useRef<TimedWord[]>([])
  const gapRangeRef = useRef<{ from: number; until: number } | null>(null)

  useLayoutEffect(() => {
    readTimeRef.current = readTime
    delayRef.current = delay
    linesRef.current = lines
    songLengthRef.current = songLength
    startAtRef.current = startAt
    activeRef.current = active
    gapRef.current = gapDots
  }, [readTime, delay, lines, songLength, startAt, active, gapDots])

  useLayoutEffect(() => {
    if (!synced) return
    const t = readTimeRef.current() - delayRef.current
    wordsRef.current = active >= 0 ? timeWords(lines, active, songLength) : []
    paintWords(boxRef.current, wordsRef.current, t)
    const range = gapRangeRef.current
    if (range) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      paintDots(boxRef.current, range.from, range.until, t, reduce)
    }
  }, [synced, active, gapDots, lines, songLength, boxRef])

  const tickRefs = useRef({ boxRef, setActive, setGapDots })
  useLayoutEffect(() => {
    tickRefs.current = { boxRef, setActive, setGapDots }
  }, [boxRef])

  const runTick = useRef(() => {})
  useLayoutEffect(() => {
    runTick.current = () => {
      const t = readTimeRef.current() - delayRef.current
      const next = activeLineIndex(linesRef.current, t)
      const { boxRef: box, setActive: setA, setGapDots: setGap } = tickRefs.current
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches

      let range: { from: number; until: number } | null = null
      if (next < 0) {
        const start = startAtRef.current
        if (start !== null && start > GAP_DOTS_SEC) {
          range = { from: 0, until: Math.max(0.2, start - 0.2) }
        }
      } else {
        const line = linesRef.current[next]
        if (line?.spacer && line.time !== null) {
          const until = linesRef.current[next + 1]?.time ?? songLengthRef.current
          range = { from: line.time, until: Math.max(line.time + 0.2, until - 0.15) }
        } else {
          const words = timeWords(linesRef.current, next, songLengthRef.current)
          range = longGapAfter(linesRef.current, next, words, t, songLengthRef.current)
        }
      }

      wordsRef.current = next >= 0 ? timeWords(linesRef.current, next, songLengthRef.current) : []
      gapRangeRef.current = range
      paintWords(box.current, wordsRef.current, t)
      if (range) paintDots(box.current, range.from, range.until, t, reduce)

      const showGap = range !== null
      if (next !== activeRef.current) {
        activeRef.current = next
        setA(next)
      }
      if (showGap !== gapRef.current) {
        gapRef.current = showGap
        setGap(showGap)
      }
    }
  })

  useEffect(() => {
    if (!synced || !playing) return
    let frame = 0
    let alive = true
    const loop = () => {
      if (!alive) return
      runTick.current()
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [synced, playing, lines, startAt])

  useEffect(() => {
    if (!synced || playing) return
    let alive = true
    const frame = requestAnimationFrame(() => {
      if (alive) runTick.current()
    })
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [synced, playing, roughPosition, delay, lines, startAt])

  return { active: synced ? active : -1, gapDots: synced ? gapDots : false }
}

function LyricSlot({
  slot,
  lines,
  words,
  colorsAccent,
}: {
  slot: Slot
  lines: Lyrics["lines"]
  words: TimedWord[]
  colorsAccent: string
}) {
  const t = useT().nowPlaying
  const line = slot.index >= 0 ? lines[slot.index] : undefined
  const chorus = Boolean(line?.background)
  const size = chorus
    ? "text-[1.15rem] leading-snug md:text-[1.7rem]"
    : "text-[1.55rem] leading-[1.2] md:text-[3.15rem] md:leading-[1.12] lg:text-[3.6rem]"

  if (slot.kind === "empty") {
    return <div className={cn("min-h-[1.4em] w-full", size)} aria-hidden />
  }

  if (slot.kind === "dots") {
    return (
      <div
        key={`dots-${slot.index}`}
        className={cn(styles.swap, "flex min-h-[1.4em] w-full items-center justify-center", size)}
        role="img"
        aria-label={t.interlude}
        style={{ "--karaoke-accent": colorsAccent } as CSSProperties}
      >
        <span className={styles.dots} data-dots="">
          {[0, 1, 2].map((k) => (
            <span key={k} className={styles.dot} data-dot="" />
          ))}
        </span>
      </div>
    )
  }

  const text = line?.text ?? ""
  const display = chorus ? `(${text})` : text
  const content =
    slot.singing && words.length > 0
      ? words.map((w, j) => (
          <Fragment key={j}>
            {j > 0 && " "}
            <span data-w className={styles.word}>
              {chorus && j === 0 ? "(" : ""}
              {w.text}
              {chorus && j === words.length - 1 ? ")" : ""}
            </span>
          </Fragment>
        ))
      : display

  return (
    <p
      key={`line-${slot.index}-${slot.singing ? "on" : "off"}`}
      className={cn(
        styles.swap,
        !slot.singing && styles.wait,
        "w-full max-w-[min(100%,52rem)] px-1 text-center font-extrabold tracking-tight break-keep",
        size,
        slot.singing ? "opacity-100" : "opacity-40"
      )}
      aria-current={slot.singing ? "true" : undefined}
    >
      {content}
    </p>
  )
}

/** 노래방: 화면 아래에 가사 두 줄을 크게 띄우고 부르는 단어가 차올라요 */
export function KaraokeLayout({ track, lyrics: lyricsState, playing, onNavigate }: ModeProps) {
  const { isPlaying, position: roughPosition, readPlaybackTime, duration } = usePlayer()
  const delay = useLyricsDelay()
  const colors = useCoverColors(track)
  const t = useT().nowPlaying
  const boxRef = useRef<HTMLDivElement>(null)
  const lyrics = lyricsState.lyrics
  const songLength = track.durationSec ?? 0
  // 미리듣기는 곡 중간부터라 가사가 노래와 안 맞아요
  const preview = duration > 0 && songLength - duration > 5
  const synced = Boolean(lyrics?.synced) && !preview
  const lines = useMemo(() => lyrics?.lines ?? [], [lyrics])
  const startAt = useMemo(() => firstLyricTime(lines), [lines])
  const { active, gapDots } = useKaraokeClock(
    boxRef,
    lines,
    synced,
    readPlaybackTime,
    roughPosition,
    isPlaying,
    delay,
    songLength,
    startAt
  )
  const words = useMemo(
    () => (synced && active >= 0 ? timeWords(lines, active, songLength) : []),
    [synced, lines, active, songLength]
  )
  const slots = useMemo(
    () => (synced ? karaokeSlots(lines, active, gapDots) : null),
    [synced, lines, active, gapDots]
  )

  const emptyCopy =
    lyrics === undefined
      ? t.findingLyrics
      : lyricsState.instrumental
        ? t.instrumental
        : lyrics && !lyrics.synced
          ? t.noLyrics
          : preview
            ? t.previewLyrics
            : t.noLyrics

  const accent = colors.palette[0] ?? colors.base

  if (!synced) {
    return (
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-8 md:pb-6">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5">
          <CoverArt
            hue={track.coverHue}
            src={track.coverUrl}
            className="size-[min(62vw,16rem)] rounded-xl shadow-2xl shadow-black/40 md:size-64"
          />
          <p className="max-w-sm text-center text-sm font-semibold text-muted-foreground">{emptyCopy}</p>
        </div>
        {/* 가사 줄 자리는 비워 두고, 컨트롤은 맨 아래에 둬요 */}
        <div className="flex shrink-0 flex-col items-center gap-3 pb-2 md:gap-4" aria-hidden>
          <div className="min-h-[1.7em] w-full text-[1.55rem] md:min-h-[1.3em] md:text-[3.15rem]" />
          <div className="min-h-[1.7em] w-full text-[1.55rem] md:min-h-[1.3em] md:text-[3.15rem]" />
        </div>
        <div className="mx-auto w-full max-w-sm shrink-0 pt-2">
          <Controls />
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-8 md:pb-6",
        !playing && styles.still
      )}
    >
      <div className="flex shrink-0 items-center gap-3 px-1 pt-1 md:gap-3.5 md:px-2">
        <CoverArt hue={track.coverHue} src={track.coverUrl} className="size-11 rounded-md md:size-12" />
        <TrackInfo track={track} onNavigate={onNavigate} size="sm" />
      </div>

      <div className="min-h-0 flex-1" aria-hidden />

      <div
        ref={boxRef}
        className="flex shrink-0 flex-col items-center justify-end gap-2 pb-5 md:gap-3 md:pb-8"
        style={{ "--karaoke-accent": accent } as CSSProperties}
      >
        <LyricSlot
          slot={slots?.top ?? { kind: "empty", index: -1, singing: false }}
          lines={lines}
          words={words}
          colorsAccent={accent}
        />
        <LyricSlot
          slot={slots?.bottom ?? { kind: "empty", index: -1, singing: false }}
          lines={lines}
          words={words}
          colorsAccent={accent}
        />
      </div>

      <div className="mx-auto w-full max-w-sm shrink-0 pt-1">
        <Controls />
      </div>
    </div>
  )
}
