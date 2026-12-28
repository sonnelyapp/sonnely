"use client"

import {
  Fragment,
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

import { useT } from "@/lib/i18n/locale"
import { type Lyrics, type TimedWord, activeLineIndex, splitUnspaced, timeWords } from "@/lib/lyrics/format"
import { kana } from "@/lib/lyrics/reading/language"
import { cn } from "@/lib/utils"
import "./lyric-font.css"
import { useLyricReadings } from "./lyric-readings"
import { useLyricsDelay } from "./lyrics-delay"
import { usePlaybackPosition, usePlayer } from "./player-context"

/** 손으로 스크롤하면 잠깐 동안은 자동 스크롤을 멈춰요 */
const MANUAL_SCROLL_PAUSE_MS = 3000

/** 줄이 바뀔 때 스크롤·페이드가 같이 느껴지게 */
const LINE_SCROLL_MS = 780

/** 첫 가사 전 반주가 이보다 길면 맨 위에 점 세 개를 보여 줘요 */
const INTRO_DOTS_SEC = 2.2

const ZERO_WIDTH_SPACE = "\u200b"

/** SUIT has no accented letters. Songs that use them keep the app font, so no word mixes two fonts */
const ACCENTED_LATIN = /[\u00c0-\u024f\u0300-\u036f\u1e00-\u1eff]/

/** 0~1 사이로 */
const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/** 단어 하나를 얼마나 불렀는지 → 글자 색이 차오른 정도 (부드러운 경계까지 포함해 -12% ~ 112%) */
function fillOf(word: TimedWord, t: number): string {
  const p = Math.min(1, Math.max(0, (t - word.start) / Math.max(0.05, word.end - word.start)))
  return `${(p * 124 - 12).toFixed(1)}%`
}

function paintWordFill(box: HTMLElement | null, lineIndex: number, words: TimedWord[], t: number) {
  if (!box || lineIndex < 0 || words.length === 0) return
  const spans = box.querySelectorAll<HTMLElement>(`[data-line="${lineIndex}"] [data-w]`)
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

/** 반주·간주 점의 --df 만 DOM에서 고쳐요. React setState로 돌리면 가사가 뚝뚝 끊겨요 */
function paintInterludeDots(box: HTMLElement | null, t: number) {
  if (!box) return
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
 * 가사 시계: 매 프레임은 DOM만 고치고, 줄 번호가 바뀔 때만 React로 다시 그려요.
 * 예전에 0.1초마다 setState 하면 단어 채움·줄 전환이 끊겨 보였어요.
 */
function useLyricsClock(
  boxRef: RefObject<HTMLDivElement | null>,
  lines: Lyrics["lines"],
  synced: boolean,
  readTime: () => number,
  roughPosition: number,
  playing: boolean,
  delay: number,
  songLength: number,
  startAt: number | null
): { active: number; introNear: boolean } {
  const [active, setActive] = useState(-1)
  const [introNear, setIntroNear] = useState(false)
  const readTimeRef = useRef(readTime)
  const delayRef = useRef(delay)
  const linesRef = useRef(lines)
  const songLengthRef = useRef(songLength)
  const startAtRef = useRef(startAt)
  const activeRef = useRef(active)
  const introNearRef = useRef(introNear)
  const wordsRef = useRef<TimedWord[]>([])

  // render 중 ref 갱신은 react-hooks/refs에 걸려서 layout에서 맞춰요
  useLayoutEffect(() => {
    readTimeRef.current = readTime
    delayRef.current = delay
    linesRef.current = lines
    songLengthRef.current = songLength
    startAtRef.current = startAt
    activeRef.current = active
    introNearRef.current = introNear
  }, [readTime, delay, lines, songLength, startAt, active, introNear])

  // 줄이 바뀌면 단어 시간표를 맞추고, 그리기 전에 한 번 채워 깜빡임을 줄여요
  useLayoutEffect(() => {
    if (!synced) return
    wordsRef.current = active >= 0 ? timeWords(lines, active, songLength) : []
    const t = readTimeRef.current() - delayRef.current
    paintWordFill(boxRef.current, active, wordsRef.current, t)
    paintInterludeDots(boxRef.current, t)
  }, [synced, active, lines, songLength, boxRef])

  const tickRefs = useRef({
    boxRef,
    setActive,
    setIntroNear,
  })
  useLayoutEffect(() => {
    tickRefs.current = { boxRef, setActive, setIntroNear }
  }, [boxRef])

  const runTick = useRef(() => {})
  useLayoutEffect(() => {
    runTick.current = () => {
      const t = readTimeRef.current() - delayRef.current
      const next = activeLineIndex(linesRef.current, t)
      const start = startAtRef.current
      const near = next < 0 && start !== null && start - t <= INTRO_DOTS_SEC
      const { boxRef: box, setActive: setA, setIntroNear: setNear } = tickRefs.current

      paintWordFill(box.current, activeRef.current, wordsRef.current, t)
      paintInterludeDots(box.current, t)

      if (next !== activeRef.current) {
        activeRef.current = next
        setA(next)
      }
      if (near !== introNearRef.current) {
        introNearRef.current = near
        setNear(near)
      }
    }
  })

  // 재생 중: 매 프레임 DOM만. roughPosition이 초 단위로 바뀌어도 루프를 다시 안 켜요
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

  // 일시정지·시크: MusicKit 정수 초가 바뀔 때 한 프레임 뒤에 맞춰요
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

  // 싱크 없는 가사는 줄 강조를 쓰지 않아요 (state는 다음 싱크 곡에서 덮어써요)
  return { active: synced ? active : -1, introNear: synced ? introNear : false }
}

/** expo-out. 줄이 올라갈 때 끝에서 부드럽게 멈추는 느낌 */
function easeOutExpo(t: number) {
  return t >= 1 ? 1 : 1 - 2 ** (-10 * t)
}

/** 지금 줄을 화면 위쪽에 두고, 이전 줄이 살짝 밀려 올라간 것처럼 보이게 스크롤해요 */
function useActiveLineScroll(
  boxRef: RefObject<HTMLDivElement | null>,
  active: number,
  manualUntil: RefObject<number>,
  readings: (string | null)[] | null
) {
  const animRef = useRef(0)
  const shownReadings = useRef(readings)

  // Pronunciation changes line heights, so put the current line back in the middle before paint
  useLayoutEffect(() => {
    if (shownReadings.current === readings) return
    shownReadings.current = readings
    const box = boxRef.current
    if (!box || Date.now() < manualUntil.current) return
    const el = box.querySelector<HTMLElement>(`[data-line="${active}"]`)
    if (!el) return
    cancelAnimationFrame(animRef.current)
    box.scrollTop = Math.max(0, el.offsetTop + el.offsetHeight / 2 - box.clientHeight * 0.5)
  }, [readings, active, boxRef, manualUntil])

  useEffect(() => {
    const box = boxRef.current
    if (!box || Date.now() < manualUntil.current) return
    // active = -1 이면 첫 가사 전 반주의 점(data-line="-1")으로. 점이 없으면(짧은 반주) 그대로 둬요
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

/**
 * 반주 구간의 점 세 개 (Apple Music 가사처럼).
 * 차오르는 양은 data-dots-from/until 을 RAF가 직접 고쳐요 (progress prop으로 setState 안 함).
 */
function InterludeDots({
  from,
  until,
  big,
  live,
}: {
  from: number
  until: number
  big: boolean
  live: boolean
}) {
  return (
    <span
      className={cn("np-dots inline-flex items-center", big ? "gap-2.5 md:gap-3.5" : "gap-2", live && "np-dots-live")}
      data-dots-from={from}
      data-dots-until={until}
      aria-hidden
    >
      {[0, 1, 2].map((k) => (
        <span key={k} className={cn("np-dot rounded-full bg-foreground", big ? "size-3 md:size-4" : "size-2.5")} />
      ))}
    </span>
  )
}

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
    // filter/translate3d 는 맥에서 가사 뒤에 네모 레이어가 보여서 쓰지 않아요
    return {
      opacity: 1,
      transform: `scale(${scale})`,
      zIndex: 2,
    }
  }
  const steps = Math.abs(distance)
  // 가사 모드는 잔상 2줄, 그 외는 4줄까지
  const hideAfter = focus ? 3 : 5
  if (steps >= hideAfter) {
    return {
      opacity: 0,
      transform: role === "past" ? "translateY(-0.5em)" : "translateY(0.6em)",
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
  // 흐림(filter: blur)도 같은 네모 박스 원인이라 투명도만 써요
  return {
    opacity,
    transform: "none",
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
  const { current, isPlaying, readPlaybackTime, duration, seek } = usePlayer()
  const roughPosition = usePlaybackPosition()
  const t = useT().nowPlaying
  const delay = useLyricsDelay()
  const boxRef = useRef<HTMLDivElement>(null)
  const manualUntil = useRef(0)
  // DRM을 못 쓰는 브라우저는 30초 미리듣기만 나와요. 곡 중간부터라 가사 시간이 안 맞아서 줄글로 보여줘요
  const songLength = current?.durationSec ?? 0
  const preview = duration > 0 && songLength - duration > 5
  const lines = lyrics.lines
  const synced = lyrics.synced && !preview
  const startAt = useMemo(() => firstLyricTime(lines), [lines])
  const { active, introNear } = useLyricsClock(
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
  // 첫 가사 전 긴 반주: 맨 위에 점 세 개가 차오르고, 가사는 아래에 흐리게 기다려요 (점만 있으면 가사가 없는 줄 알아요).
  // 가사가 시작돼도 점은 지난 줄처럼 위로 밀려 올라가게 남겨 둬요 (빼면 줄들이 한 번에 튀어요)
  const introDots = synced && startAt !== null && startAt > INTRO_DOTS_SEC
  const words = useMemo(
    () => (active >= 0 ? timeWords(lines, active, songLength) : []),
    [lines, active, songLength]
  )

  // break-keep never wraps text without spaces, so mark where Japanese and Chinese lines may break
  const wrappable = useMemo(() => lines.map((line) => splitUnspaced(line.text).join(ZERO_WIDTH_SPACE)), [lines])

  // Japanese songs only: these glyph shapes would be wrong for Chinese lyrics
  const hasKana = useMemo(() => lines.some((line) => kana.test(line.text)), [lines])
  useEffect(() => {
    if (hasKana) import("@/assets/fonts/pretendard-jp/japanese.css").catch(() => {})
  }, [hasKana])
  const hasAccents = useMemo(() => lines.some((line) => ACCENTED_LATIN.test(line.text)), [lines])

  const readings = useLyricReadings(lyrics).readings
  useActiveLineScroll(boxRef, active, manualUntil, readings)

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
          hasKana ? "font-lyrics-ja" : hasAccents ? "font-sans" : "font-lyrics",
          // np-lyrics-box: 지난 줄은 숨겼다가 마우스를 올리면 보여 줘요 (globals.css)
          "np-lyrics-box min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:none]",
          // 지금 줄의 빛·커지는 글자가 칸 양옆 경계에서 잘리지 않게, 칸을 양옆으로 넓히고 그만큼 안쪽 여백을 둬요
          "-mx-6 px-6",
          // 위아래 대칭으로 가장자리만 부드럽게 가려요
          "[mask-image:linear-gradient(180deg,transparent_0%,#000_12%,#000_88%,transparent_100%)]"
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
              {t.previewLyrics}
            </p>
          )}
          {introDots && (
            <div
              data-line="-1"
              data-role={active < 0 ? "active" : "past"}
              className={cn(
                "np-lyric-line flex items-center",
                focus ? "origin-center justify-center self-stretch" : "origin-left",
                "motion-reduce:transition-none",
                big ? "h-10 md:h-14" : "h-8"
              )}
              style={lineMotion(active < 0 ? "active" : "past", active < 0 ? 0 : -(active + 1), big, focus)}
              role="img"
              aria-label={t.interlude}
            >
              <InterludeDots from={0} until={Math.max(0.1, (startAt ?? 0) - 0.3)} big={big} live={active < 0} />
            </div>
          )}
          {lines.map((line, i) => {
              const role = lineRole(synced, i, active)
              // 첫 가사 전에는 전부 아래에서 기다리는 거리로 계산해요
              const distance = !synced ? 0 : active >= 0 ? i - active : i + 1
              const on = role === "active"
              const motion = lineMotion(role, distance, big || introNear, focus)

              // 빈 줄·간주는 큰 글자 대신 여백으로. 지금 구간이면 점 세 개가 다음 줄까지 차올라요
              if (line.spacer) {
                const gap = big ? "h-10 md:h-14" : "h-7"
                const from = line.time ?? 0
                const until = lines[i + 1]?.time ?? from
                // 지난·다음 간주는 점이 안 차오르게 from=until, 지금 구간만 RAF가 채워요
                const dotsFrom = on ? from : 0
                const dotsUntil = on && until > from ? until - 0.3 : 0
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
                    title={t.seekSection}
                    aria-label={t.interludeSeek}
                    aria-current={on ? "true" : undefined}
                  >
                    <span className={cn("transition-opacity duration-500", on ? "opacity-100" : "opacity-25")}>
                      <InterludeDots from={dotsFrom} until={dotsUntil} big={big} live={on} />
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
                // will-change-transform 은 쓰지 않아요. 쓰면 1배 크기로 그린 글자를 늘려서 커진 줄이 뿌옇게 보여요
                "np-lyric-line relative block bg-transparent tracking-tight break-keep",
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
              // 지금 줄은 단어마다 뒤에 흐린 같은 글자(data-glow)를 깔아 은은한 빛을 줘요 (globals.css .np-glow)
              const original = on
                ? words.map((w, j) => (
                    <Fragment key={j}>
                      {j > 0 && (w.joined ? ZERO_WIDTH_SPACE : " ")}
                      <span className="np-glow" data-glow={w.text}>
                        <span data-w className="np-word">
                          {w.text}
                        </span>
                      </span>
                    </Fragment>
                  ))
                : wrappable[i]
              const reading = readings?.[i]
              const content = reading ? (
                <>
                  <span className="block">{original}</span>
                  <span
                    aria-hidden="true"
                    className="mt-[0.2em] block text-[max(0.5em,0.75rem)] leading-[1.35] font-semibold tracking-normal break-words text-foreground/72"
                  >
                    {reading}
                  </span>
                </>
              ) : (
                original
              )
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
                  title={t.seekSection}
                  aria-label={`${line.text} — ${t.seekSection}`}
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
              focus && "text-center"
            )}
          >
            {lyrics.source === "apple" ? t.lyricsByApple : t.lyricsBy}
          </p>
        </div>
      </div>
    </div>
  )
}
