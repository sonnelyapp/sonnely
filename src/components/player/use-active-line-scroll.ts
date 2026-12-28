"use client"

import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from "react"

/** Scrolling by hand stops the automatic scroll for this long */
const MANUAL_SCROLL_PAUSE_MS = 3000
/** Close to the line transition in globals.css, so both feel like one movement */
const LINE_SCROLL_MS = 780

const easeOutExpo = (p: number) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p))

/** Where to scroll so the line sits in the middle. Line -1 is the intro dots. Null when there is no such line */
function centerOf(box: HTMLElement, line: number): number | null {
  const el = box.querySelector<HTMLElement>(`[data-line="${line}"]`)
  return el && Math.max(0, el.offsetTop + el.offsetHeight / 2 - box.clientHeight * 0.5)
}

/** Keeps the current line in the middle of the box. Call the returned function when the user scrolls by hand */
export function useActiveLineScroll(
  boxRef: RefObject<HTMLDivElement | null>,
  active: number,
  readings: (string | null)[] | null
): () => void {
  const frame = useRef(0)
  const manualUntil = useRef(0)
  const shownReadings = useRef(readings)

  // Pronunciation changes line heights, so put the current line back in the middle before paint
  useLayoutEffect(() => {
    if (shownReadings.current === readings) return
    shownReadings.current = readings
    const box = boxRef.current
    if (!box || Date.now() < manualUntil.current) return
    const target = centerOf(box, active)
    if (target === null) return
    cancelAnimationFrame(frame.current)
    box.scrollTop = target
  }, [readings, active, boxRef])

  useEffect(() => {
    const box = boxRef.current
    if (!box || Date.now() < manualUntil.current) return
    const target = centerOf(box, active)
    if (target === null) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      box.scrollTop = target
      return
    }

    const from = box.scrollTop
    const delta = target - from
    if (Math.abs(delta) < 1) return
    const start = performance.now()
    const step = (now: number) => {
      if (Date.now() < manualUntil.current) return
      const p = Math.min(1, (now - start) / LINE_SCROLL_MS)
      box.scrollTop = from + delta * easeOutExpo(p)
      if (p < 1) frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame.current)
  }, [active, boxRef])

  return useCallback(() => {
    manualUntil.current = Date.now() + MANUAL_SCROLL_PAUSE_MS
  }, [])
}
