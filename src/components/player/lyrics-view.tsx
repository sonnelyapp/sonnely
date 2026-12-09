"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react"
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
    // 지금 줄이 위쪽 1/3쯤에 오도록. 이전 줄은 그 위에서 살짝 보이는 위치
    const target = Math.max(0, el.offsetTop - box.clientHeight * 0.32)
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

const LINE_SIZE = {
  panel: "text-3xl leading-snug md:text-[2.1rem]",
  side: "text-[2.15rem] leading-[1.12] md:text-[2.6rem] lg:text-[3.35rem] lg:leading-[1.08]",
  focus: "text-[2.6rem] leading-[1.1] md:text-7xl md:leading-[1.05]",
}
const BACKGROUND_SIZE = {
  panel: "text-lg leading-snug font-bold md:text-xl",
  side: "text-2xl leading-snug font-bold lg:text-4xl",
  focus: "text-2xl leading-snug font-bold md:text-5xl",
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

/** 줄마다 거리·역할에 맞는 투명도·이동·크기·흐림. 멀리 있는 줄은 빨리 사라져 한눈에 적게 보여요 */
function lineMotion(role: LineRole, distance: number, big: boolean): CSSProperties {
  if (role === "plain") return {}
  if (role === "active") {
    // 지금 줄만 살짝 키워서 시선이 모이게
    const scale = big ? 1.12 : 1.07
    return {
      opacity: 1,
      transform: `translate3d(0, 0, 0) scale(${scale})`,
      filter: "blur(0px)",
      zIndex: 2,
    }
  }
  const steps = Math.min(Math.abs(distance), 5)
  if (role === "past") {
    // 지나간 줄은 위로 살짝 떠 올라가며 작아지고 흐려져요 (2줄 넘어가면 거의 안 보여요)
    const lift = big ? Math.min(1.25, 0.32 + steps * 0.28) : Math.min(0.85, 0.22 + steps * 0.16)
    const scale = Math.max(0.86, 0.96 - steps * 0.03)
    const opacity = steps >= 3 ? 0 : Math.max(0.08, 0.32 - steps * 0.12)
    const blur = big ? Math.min(5.5, steps * 1.1) : 0
    return {
      opacity,
      transform: `translate3d(0, ${(-lift).toFixed(2)}em, 0) scale(${scale.toFixed(3)})`,
      filter: big ? `blur(${blur.toFixed(2)}px)` : undefined,
      zIndex: 0,
      pointerEvents: opacity < 0.1 ? ("none" as const) : undefined,
    }
  }
  // 다음 줄은 바로 아래 1~2줄만 읽히게. 더 먼 줄은 숨겨요
  const drop = big ? Math.min(1.4, 0.4 + Math.min(steps, 3) * 0.32) : Math.min(0.7, 0.24 + steps * 0.14)
  const scale = Math.max(0.88, 0.97 - Math.min(steps, 4) * 0.02)
  const opacity =
    steps >= 3 ? 0 : steps === 1 ? (big ? 0.48 : 0.4) : Math.max(0.1, 0.28 - (steps - 1) * 0.12)
  const blur = big ? Math.min(5.5, Math.max(0, steps - 1) * 1.15 + (steps === 1 ? 0.2 : 0)) : 0
  return {
    opacity,
    transform: `translate3d(0, ${drop.toFixed(2)}em, 0) scale(${scale.toFixed(3)})`,
    filter: big ? `blur(${blur.toFixed(2)}px)` : undefined,
    zIndex: 0,
    pointerEvents: opacity < 0.1 ? ("none" as const) : undefined,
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

  return (
    <div className={cn("relative flex min-h-0 flex-col", className)}>
      <div
        ref={boxRef}
        onWheel={pauseAutoScroll}
        onTouchMove={pauseAutoScroll}
        className={cn(
          "min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none]",
          // 위아래 끝이 부드럽게 사라지게
          "[mask-image:linear-gradient(180deg,transparent 0%,#000_8%,#000_78%,transparent_100%)]"
        )}
      >
        <div
          className={cn(
            "flex flex-col items-start",
            // 줄 간격을 넓혀 한 화면에 보이는 줄 수를 줄여요
            big ? "gap-8 md:gap-12" : "gap-5",
            // 시간을 맞춘 가사는 첫 줄·마지막 줄도 위쪽까지 올 수 있게 위아래 여백을 둬요
            synced ? (big ? "pt-[30vh] pb-[64vh]" : "pt-[32%] pb-[72%]") : "py-6"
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
              const motion = lineMotion(role, distance, big || introNear)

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
                    onClick={() => seek((line.time as number) + delay)}
                    className={cn(
                      "np-lyric-line flex w-full items-center justify-start origin-left",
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
                "np-lyric-line block max-w-full origin-left text-left font-extrabold tracking-tight break-keep will-change-transform",
                "motion-reduce:transition-none motion-reduce:!translate-y-0 motion-reduce:!scale-100 motion-reduce:![filter:none]",
                line.background ? BACKGROUND_SIZE[variant] : LINE_SIZE[variant],
                on && "np-lyric-active",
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
              introWaiting && "opacity-40"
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
