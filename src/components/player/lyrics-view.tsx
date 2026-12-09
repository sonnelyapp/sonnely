"use client"

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
  type UIEvent,
} from "react"
import { Minus, Plus } from "lucide-react"

import { type Lyrics, type TimedWord, activeLineIndex, timeWords } from "@/lib/lyrics/format"
import { cn } from "@/lib/utils"
import { LYRICS_DELAY_STEP, nudgeLyricsDelay, setLyricsDelay, useLyricsDelay } from "./lyrics-delay"
import { usePlayer } from "./player-provider"

/** 손으로 스크롤하면 잠깐 동안은 자동 스크롤을 멈춰요 */
const MANUAL_SCROLL_PAUSE_MS = 3000

/** MusicKit이 소리를 내는 오디오 요소 (MusicKit 내부 이름이라 바뀌면 대신 정수 초를 써요) */
const MEDIA_ELEMENT_ID = "apple-music-player"
const TICK_MS = 100

/** 줄이 바뀔 때 스크롤·페이드가 같이 느껴지게 */
const LINE_SCROLL_MS = 780

/** 오디오 요소의 재생 위치 (초, 소수점까지). MusicKit 값과 크게 다르면(곡이 막 바뀜) 버려요 */
function mediaTime(fallback: number): number {
  const el = document.getElementById(MEDIA_ELEMENT_ID)
  const t = el instanceof HTMLMediaElement && Number.isFinite(el.currentTime) ? el.currentTime : null
  return t !== null && Math.abs(t - fallback) < 2 ? t : fallback
}

/**
 * 재생 위치 (초, 소수점까지). 지금 몇 번째 줄인지 정할 때 써요.
 * MusicKit이 알려주는 위치는 정수 초라서 가사가 최대 1초까지 늦게 넘어가요.
 * 가사를 보는 동안만 오디오 요소의 위치를 0.1초마다 읽어요.
 */
function usePrecisePosition(fallback: number, playing: boolean): number {
  const [precise, setPrecise] = useState(fallback)

  useEffect(() => {
    const read = () => setPrecise(mediaTime(fallback))
    read()
    if (!playing) return
    const timer = window.setInterval(read, TICK_MS)
    return () => window.clearInterval(timer)
    // 멈춘 동안 위치를 옮기면(fallback이 바뀌면) 한 번 다시 읽어요
  }, [playing, fallback])

  return Math.abs(precise - fallback) < 2 ? precise : fallback
}

/** 단어 하나를 얼마나 불렀는지 → 글자 색이 차오른 정도 (부드러운 경계까지 포함해 -12% ~ 112%) */
function fillOf(word: TimedWord, t: number): string {
  const p = Math.min(1, Math.max(0, (t - word.start) / Math.max(0.05, word.end - word.start)))
  return `${(p * 124 - 12).toFixed(1)}%`
}

/**
 * 지금 줄의 단어 색을 소리에 맞춰 채워요.
 * React로 다시 그리면 0.1초마다 끊겨 보여서, 화면이 그려질 때마다 단어의 --lp만 직접 바꿔요.
 */
function useWordFill(
  box: RefObject<HTMLDivElement | null>,
  lineIndex: number,
  words: TimedWord[],
  roughPosition: number,
  playing: boolean,
  delay: number
) {
  // 처음 그릴 때 깜빡이지 않게 그리기 전에 한 번 채워요. 멈춘 동안 위치를 옮기면 다시 채워요
  useLayoutEffect(() => {
    const spans = box.current?.querySelectorAll<HTMLElement>(`[data-line="${lineIndex}"] [data-w]`)
    if (!spans || spans.length === 0) return
    const paint = () => {
      const t = mediaTime(roughPosition) - delay
      spans.forEach((span, i) => {
        const word = words[i]
        if (!word) return
        span.style.setProperty("--lp", fillOf(word, t))
        const singing = t >= word.start && t < word.end
        const sung = t >= word.end
        span.toggleAttribute("data-sung", sung || singing)
        span.toggleAttribute("data-singing", singing)
      })
    }
    paint()
    if (!playing) return
    let frame = requestAnimationFrame(function loop() {
      paint()
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [box, lineIndex, words, playing, roughPosition, delay])
}

/** expo-out. 줄이 올라갈 때 끝에서 부드럽게 멈추는 느낌 */
function easeOutExpo(t: number) {
  return t >= 1 ? 1 : 1 - 2 ** (-10 * t)
}

/** 지금 줄을 화면 위쪽에 두고, 이전 줄이 살짝 밀려 올라간 것처럼 보이게 스크롤해요 */
function useActiveLineScroll(
  boxRef: RefObject<HTMLDivElement | null>,
  active: number,
  manualUntil: RefObject<number>
) {
  const animRef = useRef(0)

  useEffect(() => {
    const box = boxRef.current
    if (!box || active < 0 || Date.now() < manualUntil.current) return
    const el = box.querySelector<HTMLElement>(`[data-line="${active}"]`)
    if (!el) return

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    // 지금 줄이 화면 세로 가운데에 오도록
    const target = Math.max(0, el.offsetTop + el.offsetHeight / 2 - box.clientHeight * 0.5)
    if (reduce) {
      box.scrollTop = target
      return
    }

    cancelAnimationFrame(animRef.current)
    const from = box.scrollTop
    const delta = target - from
    if (Math.abs(delta) < 1) return

    const start = performance.now()
    const step = (now: number) => {
      if (Date.now() < manualUntil.current) return
      const p = Math.min(1, (now - start) / LINE_SCROLL_MS)
      box.scrollTop = from + delta * easeOutExpo(p)
      if (p < 1) animRef.current = requestAnimationFrame(step)
    }
    animRef.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(animRef.current)
  }, [active, boxRef, manualUntil])
}

/** 기본(비활성) 크기. 지금 줄은 lineMotion scale로 키워요. panel=기본 모드 오른쪽 */
const LINE_SIZE = {
  panel: "text-[1.5rem] leading-[1.28] md:text-[1.75rem] lg:text-[1.95rem] lg:leading-[1.2]",
  side: "text-[1.4rem] leading-[1.25] md:text-[1.65rem] lg:text-[1.95rem] lg:leading-[1.2]",
  focus: "text-[1.55rem] leading-[1.25] md:text-[2.1rem] md:leading-[1.15] lg:text-[2.4rem]",
}
const BACKGROUND_SIZE = {
  panel: "text-base leading-snug font-bold md:text-lg",
  side: "text-base leading-snug font-bold lg:text-xl",
  focus: "text-lg leading-snug font-bold md:text-2xl",
}

type LineRole = "past" | "active" | "upcoming" | "plain"

function lineRole(synced: boolean, index: number, active: number): LineRole {
  if (!synced) return "plain"
  // 첫 가사 전(반주)에도 plain(통째 볼드)로 두지 않고, 다가올 줄처럼 흐리게 둬요
  if (active < 0) return "upcoming"
  if (index === active) return "active"
  if (index < active) return "past"
  return "upcoming"
}

/** 글자가 있는 첫 가사 시각. 반주 인트로 길이를 재요 */
function firstLyricTime(lines: Lyrics["lines"]): number | null {
  for (const line of lines) {
    if (line.time !== null && !line.spacer && line.text) return line.time
  }
  return null
}

/** 반주가 이보다 길면 가사를 숨기고 점만 보여 줘요 */
const INTRO_HIDE_SEC = 2.2

/**
 * Apple Music 가사 느낌: 지금 줄은 밝고 크고, 아래 줄은 작고 옅으며 멀수록 살짝 흐려요.
 * focus(가사 모드)는 한 줄씩 더 강하게 강조해요.
 */
/**
 * 지금 줄이 커져도 칸 밖으로 잘리지 않게, 줄 너비를 (칸 너비 ÷ 커지는 배율)까지만 써요.
 * 배율은 lineMotion의 지금 줄 배율과 같아야 해요. panel도 반주 직전엔 1.38배라 같이 맞춰요.
 */
const LINE_MAX_WIDTH = {
  focus: "max-w-[min(calc(100%/1.5),36rem)]",
  side: "max-w-[calc(100%/1.38)]",
  panel: "max-w-[calc(100%/1.38)]",
} as const

function lineMotion(role: LineRole, distance: number, big: boolean, focus = false): CSSProperties {
  if (role === "plain") return {}
  if (role === "active") {
    const scale = focus ? 1.5 : big ? 1.38 : 1.3
    return {
      opacity: 1,
      transform: `translate3d(0, 0, 0) scale(${scale})`,
      filter: "blur(0px)",
      zIndex: 2,
    }
  }
  const steps = Math.abs(distance)
  // 가사 모드는 잔상 2줄, 그 외는 4줄까지
  const hideAfter = focus ? 3 : 5
  if (steps >= hideAfter) {
    return {
      opacity: 0,
      transform: role === "past" ? "translate3d(0, -0.5em, 0)" : "translate3d(0, 0.6em, 0)",
      filter: "blur(3px)",
      pointerEvents: "none",
      zIndex: 0,
    }
  }
  const opacity = focus
    ? steps === 1
      ? 0.28
      : 0.12
    : steps === 1
      ? big
        ? 0.36
        : 0.38
      : steps === 2
        ? big
          ? 0.22
          : 0.24
        : Math.max(0.08, 0.16 - (steps - 3) * 0.04)
  const blur = focus
    ? Math.min(2.8, steps * 0.9)
    : Math.min(big ? 3.2 : 1.8, (steps - 1) * (big ? 0.85 : 0.5))
  return {
    opacity,
    transform: "translate3d(0, 0, 0) scale(1)",
    filter: blur > 0 ? `blur(${blur.toFixed(2)}px)` : undefined,
    zIndex: 0,
    pointerEvents: opacity < 0.12 ? ("none" as const) : undefined,
  }
}

/**
 * 재생 위치에 맞춰 지금 줄이 밝아지고 화면 위쪽으로 따라가는 가사 (Apple Music 가사 화면처럼).
 * 줄이 바뀔 때 이전 가사는 살짝 위로 밀려 올라가고, 다음 줄은 아래에서 올라와요.
 * panel: 재생 화면 오른쪽 탭 / side: 몰입 모드 오른쪽 반 / focus: 가사 모드 (가장 크게)
 */
export function LyricsView({
  lyrics,
  variant,
  className,
}: {
  lyrics: Lyrics
  variant: "panel" | "side" | "focus"
  className?: string
}) {
  const { current, isPlaying, position: roughPosition, duration, seek } = usePlayer()
  const delay = useLyricsDelay()
  // 싱크 조절만큼 가사 시계를 늦춰요
  const position = usePrecisePosition(roughPosition, isPlaying) - delay
  const boxRef = useRef<HTMLDivElement>(null)
  const manualUntil = useRef(0)
  // DRM을 못 쓰는 브라우저는 30초 미리듣기만 나와요. 곡 중간부터라 가사 시간이 안 맞아서 줄글로 보여줘요
  const songLength = current?.durationSec ?? 0
  const preview = duration > 0 && songLength - duration > 5
  const lines = lyrics.lines
  const synced = lyrics.synced && !preview
  const active = synced ? activeLineIndex(lines, position) : -1
  const startAt = useMemo(() => firstLyricTime(lines), [lines])
  // 첫 가사 전 긴 반주: 통째로 밝게 두지 않고 숨겼다가, 시작 직전에만 흐리게 보여 줘요
  const untilFirst = startAt !== null ? startAt - position : 0
  const introWaiting = synced && active < 0 && untilFirst > INTRO_HIDE_SEC
  const introNear = synced && active < 0 && untilFirst <= INTRO_HIDE_SEC
  const words = useMemo(
    () => (active >= 0 ? timeWords(lines, active, songLength) : []),
    [lines, active, songLength]
  )

  useWordFill(boxRef, active, words, roughPosition, isPlaying, delay)
  useActiveLineScroll(boxRef, active, manualUntil)

  const pauseAutoScroll = () => {
    manualUntil.current = Date.now() + MANUAL_SCROLL_PAUSE_MS
  }

  const big = variant !== "panel"
  const focus = variant === "focus"

  // 가사 칸은 방향키로 움직이지 않게 해요 (지금 줄이 커지면서 옆으로 넘친 만큼 밀리거나, 자동 스크롤과 싸워요)
  const blockArrowScroll = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key.startsWith("Arrow")) e.preventDefault()
  }
  // 넘친 부분이 스크롤로 밀려 들어오면 바로 제자리로
  const keepLeft = (e: UIEvent<HTMLDivElement>) => {
    if (e.currentTarget.scrollLeft !== 0) e.currentTarget.scrollLeft = 0
  }
  // 줄을 마우스로 눌러도 초점이 남지 않게 해요. 그래야 테두리가 안 생기고 방향키가 재생 단축키로 가요
  const noFocusOnClick = (e: MouseEvent) => e.preventDefault()

  return (
    <div className={cn("relative flex min-h-0 flex-col", className)}>
      <div
        ref={boxRef}
        onWheel={pauseAutoScroll}
        onTouchMove={pauseAutoScroll}
        onKeyDown={blockArrowScroll}
        onScroll={keepLeft}
        className={cn(
          "min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:none]",
          // 위아래 대칭으로 가장자리만 부드럽게 가려요
          "[mask-image:linear-gradient(180deg,transparent 0%,#000_12%,#000_88%,transparent_100%)]"
        )}
      >
        <div
          className={cn(
            "flex flex-col",
            // 가사 모드는 가로 가운데, 나머지는 왼쪽
            focus ? "items-center" : "items-start",
            big ? "gap-6 md:gap-9" : "gap-5 md:gap-7",
            // vh로 위아래를 맞춰 지금 줄이 세로 가운데에 오게
            synced ? (big ? "py-[42vh]" : "py-[36vh]") : "py-6"
          )}
        >
          {preview && lyrics.synced && (
            <p className="text-xs font-semibold text-muted-foreground">
              미리듣기 중이라 가사가 노래에 맞춰 넘어가지 않아요.
            </p>
          )}
          {introWaiting && (
            <div
              data-line="-1"
              className={cn(
                "np-lyric-line flex items-center",
                focus && "justify-center",
                big ? "min-h-[2.5rem] text-2xl md:text-4xl" : "min-h-8 text-lg"
              )}
              aria-label="반주 중"
            >
              <span className="animate-pulse font-bold tracking-[0.4em] text-muted-foreground/70">···</span>
            </div>
          )}
          {!introWaiting &&
            lines.map((line, i) => {
              const role = lineRole(synced, i, active)
              // 첫 가사 전에는 전부 아래에서 기다리는 거리로 계산해요
              const distance = !synced ? 0 : active >= 0 ? i - active : i + 1
              const on = role === "active"
              const motion = lineMotion(role, distance, big || introNear, focus)

              // 빈 줄·간주는 큰 글자 대신 여백으로. 지금 구간이면 점 세 개로 숨 쉬는 느낌을 줘요
              if (line.spacer) {
                const gap = big ? "h-10 md:h-14" : "h-7"
                return synced && line.time !== null ? (
                  <button
                    key={i}
                    type="button"
                    data-line={i}
                    data-role={role}
                    data-spacer=""
                    onMouseDown={noFocusOnClick}
                    onClick={() => seek((line.time as number) + delay)}
                    className={cn(
                      "np-lyric-line flex w-full items-center",
                      focus ? "origin-center justify-center" : "origin-left justify-start",
                      "motion-reduce:transition-none",
                      gap
                    )}
                    style={motion}
                    aria-label="간주"
                    aria-current={on ? "true" : undefined}
                  >
                    <span
                      className={cn(
                        "text-lg font-bold tracking-[0.35em] text-muted-foreground transition-opacity duration-500",
                        on ? "opacity-70" : "opacity-25"
                      )}
                      aria-hidden
                    >
                      ···
                    </span>
                  </button>
                ) : (
                  <div
                    key={i}
                    data-line={i}
                    data-role={role}
                    data-spacer=""
                    className={cn("np-lyric-line", gap)}
                    style={motion}
                    aria-hidden
                  />
                )
              }

              const cls = cn(
                "np-lyric-line block tracking-tight break-keep will-change-transform",
                LINE_MAX_WIDTH[variant],
                focus ? "origin-center text-center" : "origin-left text-left",
                "motion-reduce:transition-none motion-reduce:!translate-y-0 motion-reduce:!scale-100",
                on ? "font-extrabold" : "font-bold",
                line.background ? BACKGROUND_SIZE[variant] : LINE_SIZE[variant],
                on && "np-lyric-active",
                on && focus && "np-lyric-spotlight",
                role === "upcoming" && Math.abs(distance) === 1 && "np-lyric-next",
                !synced && "opacity-90"
              )
              const content = on
                ? words.map((w, j) => (
                    <span key={j}>
                      {j > 0 && " "}
                      <span data-w className="np-word">
                        {w.text}
                      </span>
                    </span>
                  ))
                : line.text
              return synced && line.time !== null ? (
                <button
                  key={i}
                  type="button"
                  data-line={i}
                  data-role={role}
                  onMouseDown={noFocusOnClick}
                  onClick={() => seek((line.time as number) + delay)}
                  className={cls}
                  style={motion}
                  aria-current={on ? "true" : undefined}
                >
                  {content}
                </button>
              ) : (
                <p key={i} data-line={i} data-role={role} className={cls} style={motion}>
                  {content}
                </p>
              )
            })}
          <p
            className={cn(
              "text-xs font-semibold text-muted-foreground/70",
              synced && "mt-6",
              introWaiting && "opacity-40",
              focus && "text-center"
            )}
          >
            가사 제공: LRCLIB
          </p>
        </div>
      </div>
      {synced && (
        <DelayControl
          delay={delay}
          className={variant === "focus" ? "absolute top-0 right-4 md:right-8" : "absolute top-0 right-0"}
        />
      )}
    </div>
  )
}

/** 가사가 소리보다 빠르거나 늦을 때 0.1초씩 맞추는 버튼. 가운데 숫자를 누르면 원래대로 */
function DelayControl({ delay, className }: { delay: number; className?: string }) {
  const label = delay === 0 ? "싱크" : `${delay > 0 ? "+" : ""}${delay.toFixed(1)}초`
  const button = "grid size-7 place-items-center rounded-full hover:bg-foreground/15 hover:text-foreground"
  return (
    <div
      role="group"
      aria-label="가사 싱크 조절"
      className={cn(
        "flex items-center rounded-full bg-black/30 p-0.5 text-xs font-semibold text-muted-foreground backdrop-blur-md",
        className
      )}
    >
      <button
        type="button"
        onClick={() => nudgeLyricsDelay(-LYRICS_DELAY_STEP)}
        aria-label="가사 0.1초 빠르게"
        title="가사가 소리보다 늦으면 눌러요"
        className={button}
      >
        <Minus className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setLyricsDelay(0)}
        disabled={delay === 0}
        title={delay === 0 ? "가사가 소리와 안 맞으면 양옆 버튼으로 맞춰요" : "원래대로"}
        className="min-w-12 px-1 tabular-nums hover:text-foreground disabled:hover:text-muted-foreground"
      >
        {label}
      </button>
      <button
        type="button"
        onClick={() => nudgeLyricsDelay(LYRICS_DELAY_STEP)}
        aria-label="가사 0.1초 느리게"
        title="가사가 소리보다 빠르면 눌러요"
        className={button}
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  )
}
