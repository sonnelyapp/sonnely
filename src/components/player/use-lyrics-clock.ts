"use client"

import { type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react"

import { activeLineIndex, type Lyrics, type TimedWord, timeWords } from "@/lib/lyrics/format"
import { usePlaybackPosition } from "./player-context"

/** An intro longer than this shows three dots above the lyrics */
export const INTRO_DOTS_SEC = 2.2

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/** How far the color has filled a word. Runs from -12% to 112% to leave room for the soft edge */
function fillOf(word: TimedWord, t: number): string {
  const p = clamp01((t - word.start) / Math.max(0.05, word.end - word.start))
  return `${(p * 124 - 12).toFixed(1)}%`
}

function paintWordFill(box: HTMLElement, lineIndex: number, words: TimedWord[], t: number) {
  if (words.length === 0) return
  box.querySelectorAll<HTMLElement>(`[data-line="${lineIndex}"] [data-w]`).forEach((span, i) => {
    const word = words[i]
    if (!word) return
    const singing = t >= word.start && t < word.end
    span.style.setProperty("--lp", fillOf(word, t))
    span.toggleAttribute("data-sung", singing || t >= word.end)
    span.toggleAttribute("data-singing", singing)
  })
}

function paintInterludeDots(box: HTMLElement, t: number) {
  for (const group of box.querySelectorAll<HTMLElement>("[data-dots-from]")) {
    const from = Number(group.dataset.dotsFrom)
    const until = Number(group.dataset.dotsUntil)
    if (!Number.isFinite(from) || !Number.isFinite(until) || until <= from) continue
    const progress = clamp01((t - from) / (until - from))
    group.querySelectorAll<HTMLElement>(".np-dot").forEach((dot, k) => {
      dot.style.setProperty("--df", String(clamp01(progress * 3 - k)))
    })
  }
}

/**
 * Follows the song: which line is sung now, and how far its words and the interlude dots are filled.
 * Every frame only touches the DOM. React redraws when the line changes, because redrawing more often makes it stutter.
 * While paused, render PausedLyricsClock with tick.
 */
export function useLyricsClock({
  boxRef,
  lines,
  synced,
  readTime,
  playing,
  delay,
  songLength,
  startAt,
}: {
  boxRef: RefObject<HTMLDivElement | null>
  lines: Lyrics["lines"]
  synced: boolean
  readTime: () => number
  playing: boolean
  delay: number
  songLength: number
  /** When the first line starts */
  startAt: number | null
}) {
  const [active, setActive] = useState(-1)
  const [introNear, setIntroNear] = useState(false)
  const words = useMemo(() => timeWords(lines, active, songLength), [lines, active, songLength])

  const paint = useCallback(
    (t: number) => {
      if (!boxRef.current) return
      paintWordFill(boxRef.current, active, words, t)
      paintInterludeDots(boxRef.current, t)
    },
    [boxRef, active, words]
  )

  const tick = useCallback(() => {
    const t = readTime() - delay
    paint(t)
    const next = activeLineIndex(lines, t)
    const near = next < 0 && startAt !== null && startAt - t <= INTRO_DOTS_SEC
    if (next !== active) setActive(next)
    if (near !== introNear) setIntroNear(near)
  }, [readTime, delay, paint, lines, startAt, active, introNear])

  // Fill a new line before it is drawn, so it does not flash
  useLayoutEffect(() => {
    if (synced) paint(readTime() - delay)
  }, [synced, paint, readTime, delay])

  // A layout effect, so no frame runs a tick from before the last render
  useLayoutEffect(() => {
    if (!synced || !playing) return
    let frame = requestAnimationFrame(function loop() {
      tick()
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [synced, playing, tick])

  return { active: synced ? active : -1, introNear: synced && introNear, words, tick }
}

/**
 * Moves the lyrics when the position changes while paused.
 * Draws nothing. It is a component so that a new position redraws only this and not every line.
 */
export function PausedLyricsClock({ tick }: { tick: () => void }) {
  const position = usePlaybackPosition()
  useEffect(() => {
    const frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [tick, position])
  return null
}
