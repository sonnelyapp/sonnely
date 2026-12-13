"use client"

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react"

import { CoverArt } from "@/components/cover-art"
import { useLocale } from "@/lib/i18n/locale"
import { INTL_LOCALE } from "@/lib/i18n/locale-script"
import { cn } from "@/lib/utils"
import { Controls, TrackInfo } from "../now-playing-parts"
import { usePlayer } from "../player-provider"
import { useCoverColors } from "../use-cover-colors"
import type { ModeProps } from "./types"
import styles from "./clock.module.css"

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

/** 번인 방지 자리. 정수 px라 멈춰 있을 때 글자가 흐려지지 않아요 */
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

const CLOCK_SIZE = "text-[clamp(4.5rem,min(21vw,30vh),11rem)] leading-none"

/** 움직임 줄이기 설정 (prefers-reduced-motion) */
function useReducedMotion() {
  return useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => false)
}

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

function readReducedMotion() {
  return window.matchMedia(REDUCED_MOTION).matches
}

/** 지금 시각. 매 프레임이 아니라 초가 바뀌는 순간에 한 번씩만 다시 읽어요 */
function useDeskClock() {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    let timer = 0
    const tick = () => {
      const current = new Date()
      setNow(current)
      // 다음 초 경계 바로 뒤로 예약해요 (밀린 만큼 스스로 맞춰져요)
      timer = window.setTimeout(tick, 1000 - (current.getTime() % 1000) + 8)
    }
    tick()
    return () => window.clearTimeout(timer)
  }, [])

  return now
}

/** 시:분. 언어 기본 12/24시간을 따르고, 콜론만 따로 깜빡여요 */
function ClockFace({ now, format }: { now: Date; format: Intl.DateTimeFormat }) {
  const parts = format.formatToParts(now)
  const period = parts.findIndex((p) => p.type === "dayPeriod")

  return (
    <time
      dateTime={now.toISOString()}
      className={cn(styles.face, "relative inline-block font-bold tracking-tight", CLOCK_SIZE)}
    >
      {parts.map((part, i) => {
        // 오전/오후 옆 띄어쓰기는 여백으로 대신해요
        if (part.type === "literal" && !part.value.trim() && (i === period - 1 || i === period + 1)) return null
        if (part.type === "dayPeriod") {
          // 숫자가 가운데 오도록 오전/오후는 숫자 바깥에 붙여요
          return (
            <span
              key={i}
              className={cn(
                "absolute bottom-[0.1em] text-[0.2em] font-semibold tracking-normal whitespace-nowrap",
                i === 0 ? "right-full mr-[0.4em]" : "left-full ml-[0.4em]"
              )}
            >
              {part.value}
            </span>
          )
        }
        if (part.type === "literal" && part.value.includes(":")) {
          // 초마다 key가 바뀌어 깜빡임이 초 경계에서 다시 시작해요
          return (
            <span key={`colon-${now.getSeconds()}`} className={styles.colon}>
              {part.value}
            </span>
          )
        }
        return <span key={i}>{part.value}</span>
      })}
    </time>
  )
}

/** 재생 진행 막대. 매 프레임 ref로 그리고 React 상태는 건드리지 않아요 */
function ProgressLine({ playing }: { playing: boolean }) {
  const { readPlaybackTime, duration, position } = usePlayer()
  const fillRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fill = fillRef.current
    if (!fill || duration <= 0) return

    const paint = () => {
      const ratio = Math.min(1, Math.max(0, readPlaybackTime() / duration))
      fill.style.transform = `scaleX(${ratio})`
    }
    paint()
    // 멈춰 있으면 한 번만 그려요 (넘겨 듣기하면 position이 바뀌어 다시 그려요)
    if (!playing) return

    let frame = requestAnimationFrame(function loop() {
      paint()
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [playing, duration, position, readPlaybackTime])

  return (
    <div className="h-0.5 w-full overflow-hidden rounded-full bg-white/15" aria-hidden>
      <div
        ref={fillRef}
        className="h-full w-full origin-left rounded-full bg-white/75"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  )
}

/** 시계: 책상 위에 켜 둘 큰 디지털 시계. 아래에 날짜, 작은 커버와 곡 정보 */
export function ClockLayout({ track, playing, onNavigate }: ModeProps) {
  const { station, duration } = usePlayer()
  const intl = INTL_LOCALE[useLocale()]
  const colors = useCoverColors(track)
  const reduce = useReducedMotion()
  const now = useDeskClock()
  // 라이브 라디오는 길이가 없어 진행 막대를 빼요
  const showProgress = station?.isLive !== true && duration > 0

  const timeFormat = useMemo(() => new Intl.DateTimeFormat(intl, { hour: "numeric", minute: "2-digit" }), [intl])
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(intl, { weekday: "long", month: "long", day: "numeric" }),
    [intl]
  )

  // 번인 방지: 몇 분마다 다음 자리로 천천히 옮겨요
  const [dx, dy] = now && !reduce ? SHIFTS[Math.floor(now.getTime() / SHIFT_EVERY_MS) % SHIFTS.length]! : [0, 0]

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-10 md:pb-6",
        reduce && styles.still
      )}
      style={
        {
          "--clock-glow": colors.base,
          // 멈추면 커버 빛을 조금 낮춰요
          "--clock-glow-mix": playing ? "40%" : "18%",
        } as CSSProperties
      }
    >
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        <div
          className={cn(styles.shift, "flex w-full max-w-3xl flex-col items-center")}
          style={{ transform: `translate(${dx}px, ${dy}px)` }}
        >
          {now ? (
            <>
              <ClockFace now={now} format={timeFormat} />
              <p className={cn(styles.face, "mt-3 text-base font-semibold tracking-wide md:mt-5 md:text-xl")}>
                {dateFormat.format(now)}
              </p>
            </>
          ) : (
            // 첫 시각을 읽기 전 (서버 렌더) 자리만 잡아 둬요
            <div aria-hidden>
              <p className={cn("font-bold tracking-tight tabular-nums opacity-0", CLOCK_SIZE)}>00:00</p>
              <p className="mt-3 text-base opacity-0 md:mt-5 md:text-xl">&nbsp;</p>
            </div>
          )}

          <div className="mt-8 flex w-full max-w-xs flex-col gap-3 md:mt-12">
            <div className="flex min-w-0 items-center gap-3">
              <CoverArt
                hue={track.coverHue}
                src={track.coverUrl}
                className="size-12 shrink-0 rounded-md shadow-[0_8px_28px_rgb(0_0_0/0.45)]"
              />
              <TrackInfo track={track} onNavigate={onNavigate} size="sm" />
            </div>
            {showProgress && <ProgressLine playing={playing} />}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-sm shrink-0 pt-2">
        <Controls compact />
      </div>
    </div>
  )
}
