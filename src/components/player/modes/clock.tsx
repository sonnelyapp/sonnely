"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react"

import { CoverArt } from "@/components/cover-art"
import { useLocale } from "@/lib/i18n/locale"
import { INTL_LOCALE } from "@/lib/i18n/locale-script"
import { cn } from "@/lib/utils"
import { Controls, TrackInfo } from "../now-playing-parts"
import { useCoverColors } from "../use-cover-colors"
import { useReducedMotion } from "../use-reduced-motion"
import type { ModeProps } from "./types"
import styles from "./clock.module.css"

/** Burn-in shifts in whole pixels so idle text stays sharp */
const SHIFTS: [number, number][] = [
  [0, 0],
  [4, -3],
  [-3, 4],
  [5, 2],
  [-4, -4],
  [2, 5],
  [-5, 1],
  [3, -5],
]
const SHIFT_EVERY_MS = 3 * 60 * 1000

/** Minute clock: refresh on the next minute, and once when the tab is shown again */
function useDeskClock() {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    let timer = 0
    const arm = () => {
      window.clearTimeout(timer)
      const current = new Date()
      setNow(current)
      timer = window.setTimeout(arm, 60000 - (current.getTime() % 60000) + 16)
    }
    const onVis = () => {
      if (document.visibilityState === "visible") arm()
    }
    arm()
    document.addEventListener("visibilitychange", onVis)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener("visibilitychange", onVis)
    }
  }, [])

  return now
}

function inkAt(index: number, count: number) {
  const pale = count <= 1 ? 0 : Math.round((index / (count - 1)) * 100)
  return `color-mix(in oklab, var(--soft) ${pale}%, var(--strong))`
}

/** One tabular digit. Only a changed place animates; the old glyph is removed on animationend */
function FlipDigit({ char, ink, reduce }: { char: string; ink: string; reduce: boolean }) {
  const [seen, setSeen] = useState(char)
  const [leaving, setLeaving] = useState<string | null>(null)

  if (char !== seen) {
    setSeen(char)
    setLeaving(reduce ? null : seen)
  }

  return (
    <span className={styles.digit} style={{ "--ink": ink } as CSSProperties}>
      {leaving !== null && (
        <span
          className={cn(styles.glyph, styles.out)}
          aria-hidden
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setLeaving(null)
          }}
        >
          {leaving}
        </span>
      )}
      <span className={cn(styles.glyph, leaving !== null && styles.in)}>{char}</span>
    </span>
  )
}

function ClockFace({
  now,
  format,
  reduce,
  tuckPeriod,
}: {
  now: Date
  format: Intl.DateTimeFormat
  reduce: boolean
  tuckPeriod: boolean
}) {
  const parts = format.formatToParts(now)
  const hour = parts.find((p) => p.type === "hour")?.value ?? ""
  const minute = parts.find((p) => p.type === "minute")?.value ?? ""
  const period = parts.find((p) => p.type === "dayPeriod")?.value
  const periodOnLeft = parts[0]?.type === "dayPeriod"
  const chars = [...hour, ...minute]

  return (
    <time dateTime={now.toISOString()} className={styles.face}>
      {period && periodOnLeft && !tuckPeriod && (
        <span className={cn(styles.period, styles.periodLeft)}>{period}</span>
      )}
      {hour.split("").map((char, i) => (
        <FlipDigit key={`h${hour.length - i}`} char={char} ink={inkAt(i, chars.length)} reduce={reduce} />
      ))}
      <span className={styles.colon} aria-hidden>
        :
      </span>
      {minute.split("").map((char, i) => (
        <FlipDigit
          key={`m${i}`}
          char={char}
          ink={inkAt(hour.length + i, chars.length)}
          reduce={reduce}
        />
      ))}
      {period && !periodOnLeft && !tuckPeriod && (
        <span className={cn(styles.period, styles.periodRight)}>{period}</span>
      )}
    </time>
  )
}

/** Desk clock: large time, date, then a small cover and song line */
export function ClockLayout({ track, playing, onNavigate }: ModeProps) {
  const intl = INTL_LOCALE[useLocale()]
  const colors = useCoverColors(track)
  const reduce = useReducedMotion()
  const now = useDeskClock()

  const timeFormat = useMemo(() => new Intl.DateTimeFormat(intl, { hour: "numeric", minute: "2-digit" }), [intl])
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(intl, { weekday: "long", month: "long", day: "numeric" }),
    [intl]
  )

  const parts = now ? timeFormat.formatToParts(now) : []
  const period = parts.find((p) => p.type === "dayPeriod")?.value
  const hour = parts.find((p) => p.type === "hour")?.value ?? ""
  const minute = parts.find((p) => p.type === "minute")?.value ?? ""
  const periodOnLeft = parts[0]?.type === "dayPeriod"
  const blockRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLSpanElement>(null)
  const [tuckPeriod, setTuckPeriod] = useState(false)

  useLayoutEffect(() => {
    const fit = () => {
      const face = blockRef.current?.querySelector("time")
      const mark = measureRef.current
      if (!period || !face || !mark) {
        setTuckPeriod((was) => (was ? false : was))
        return
      }
      const box = face.getBoundingClientRect()
      const need = mark.offsetWidth + 10
      const next = periodOnLeft ? box.left < need + 8 : window.innerWidth - box.right < need + 8
      setTuckPeriod((was) => (was === next ? was : next))
    }
    fit()
    window.addEventListener("resize", fit)
    return () => window.removeEventListener("resize", fit)
  }, [now, period, periodOnLeft, hour, minute])

  const [dx, dy] = now && !reduce ? SHIFTS[Math.floor(now.getTime() / SHIFT_EVERY_MS) % SHIFTS.length]! : [0, 0]

  return (
    <div
      className={cn(styles.root, reduce && styles.still)}
      style={
        {
          "--clock-glow": colors.base,
          "--clock-glow-mix": playing ? "40%" : "18%",
        } as CSSProperties
      }
    >
      <div className={styles.stage}>
        <div className={styles.shift} style={{ transform: `translate(${dx}px, ${dy}px)` }}>
          {now ? (
            <div ref={blockRef} className={styles.block}>
              {period && (
                <span ref={measureRef} className={styles.periodMeasure} aria-hidden>
                  {period}
                </span>
              )}
              <ClockFace now={now} format={timeFormat} reduce={reduce} tuckPeriod={tuckPeriod} />
              <p className={styles.date}>
                {tuckPeriod && period ? `${period}  ${dateFormat.format(now)}` : dateFormat.format(now)}
              </p>
              <div className={styles.track}>
                <CoverArt
                  hue={track.coverHue}
                  src={track.coverUrl}
                  className="size-12 shrink-0 rounded-[10px] shadow-[0_8px_28px_rgb(0_0_0/0.45)]"
                />
                <TrackInfo track={track} onNavigate={onNavigate} size="sm" />
              </div>
            </div>
          ) : (
            <div aria-hidden className={styles.block}>
              <p className={cn(styles.face, styles.placeholder)}>00:00</p>
              <p className={cn(styles.date, styles.placeholder)}>&nbsp;</p>
            </div>
          )}
        </div>
      </div>

      <Controls className={styles.controls} />
    </div>
  )
}
