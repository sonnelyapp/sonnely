"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"

import { type Lyrics, type TimedWord, activeLineIndex, timeWords } from "@/lib/lyrics/format"
import { cn } from "@/lib/utils"
import { usePlayer } from "./player-provider"

/** 손으로 스크롤하면 잠깐 동안은 자동 스크롤을 멈춰요 */
const MANUAL_SCROLL_PAUSE_MS = 3000

/** MusicKit이 소리를 내는 오디오 요소 (MusicKit 내부 이름이라 바뀌면 대신 정수 초를 써요) */
const MEDIA_ELEMENT_ID = "apple-music-player"
const TICK_MS = 100
/** 단어 색이 소리보다 살짝 먼저 차올라야 맞아 보여요 */
const WORD_LEAD_SEC = 0.08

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
  box: React.RefObject<HTMLDivElement | null>,
  lineIndex: number,
  words: TimedWord[],
  roughPosition: number,
  playing: boolean
) {
  // 처음 그릴 때 깜빡이지 않게 그리기 전에 한 번 채워요. 멈춘 동안 위치를 옮기면 다시 채워요
  useLayoutEffect(() => {
    const spans = box.current?.querySelectorAll<HTMLElement>(`[data-line="${lineIndex}"] [data-w]`)
    if (!spans || spans.length === 0) return
    const paint = () => {
      const t = mediaTime(roughPosition) + WORD_LEAD_SEC
      spans.forEach((span, i) => {
        const word = words[i]
        if (!word) return
        span.style.setProperty("--lp", fillOf(word, t))
        span.toggleAttribute("data-sung", t >= word.start)
      })
    }
    paint()
    if (!playing) return
    let frame = requestAnimationFrame(function loop() {
      paint()
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [box, lineIndex, words, playing, roughPosition])
}

/**
 * 재생 위치에 맞춰 지금 줄이 밝아지고 화면 위쪽으로 따라가는 가사 (Apple Music 가사 화면처럼).
 * 지금 줄은 부르는 단어까지 하얗게 차오르고, 먼 줄일수록 흐려져요.
 * panel: 재생 화면 오른쪽 탭 / focus: 가사 모드 (크게)
 */
export function LyricsView({
  lyrics,
  variant,
  className,
}: {
  lyrics: Lyrics
  variant: "panel" | "focus"
  className?: string
}) {
  const { current, isPlaying, position: roughPosition, duration, seek } = usePlayer()
  const position = usePrecisePosition(roughPosition, isPlaying)
  const boxRef = useRef<HTMLDivElement>(null)
  const manualUntil = useRef(0)
  // DRM을 못 쓰는 브라우저는 30초 미리듣기만 나와요. 곡 중간부터라 가사 시간이 안 맞아서 줄글로 보여줘요
  const songLength = current?.durationSec ?? 0
  const preview = duration > 0 && songLength - duration > 5
  const lines = lyrics.lines
  const synced = lyrics.synced && !preview
  const active = synced ? activeLineIndex(lines, position) : -1
  const words = useMemo(
    () => (active >= 0 ? timeWords(lines, active, songLength) : []),
    [lines, active, songLength]
  )

  useWordFill(boxRef, active, words, roughPosition, isPlaying)

  useEffect(() => {
    const box = boxRef.current
    if (!box || active < 0 || Date.now() < manualUntil.current) return
    const el = box.querySelector<HTMLElement>(`[data-line="${active}"]`)
    if (!el) return
    box.scrollTo({ top: el.offsetTop - box.clientHeight * 0.3, behavior: "smooth" })
  }, [active])

  const pauseAutoScroll = () => {
    manualUntil.current = Date.now() + MANUAL_SCROLL_PAUSE_MS
  }

  const focus = variant === "focus"

  return (
    <div
      ref={boxRef}
      onWheel={pauseAutoScroll}
      onTouchMove={pauseAutoScroll}
      className={cn(
        "relative min-h-0 overflow-y-auto overscroll-contain [scrollbar-width:none]",
        // 위아래 끝이 부드럽게 사라지게
        "[mask-image:linear-gradient(180deg,transparent,#000_10%,#000_82%,transparent)]",
        className
      )}
    >
      <div
        className={cn(
          "flex flex-col items-start",
          focus ? "gap-6 md:gap-9" : "gap-4",
          // 시간을 맞춘 가사는 첫 줄·마지막 줄도 위쪽까지 올 수 있게 위아래 여백을 둬요
          synced ? (focus ? "pt-[28vh] pb-[60vh]" : "pt-[30%] pb-[70%]") : "py-6"
        )}
      >
        {preview && lyrics.synced && (
          <p className="text-xs font-semibold text-muted-foreground">
            미리듣기 중이라 가사가 노래에 맞춰 넘어가지 않아요.
          </p>
        )}
        {lines.map((line, i) => {
          const on = synced && i === active
          const distance = synced && active >= 0 ? Math.abs(i - active) : 0
          const cls = cn(
            "block max-w-full origin-left text-left font-extrabold tracking-tight break-keep",
            "transition-[opacity,transform,filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            line.background
              ? focus
                ? "text-xl leading-snug font-bold md:text-4xl"
                : "text-base leading-snug font-bold md:text-lg"
              : focus
                ? "text-[2rem] leading-[1.15] md:text-6xl md:leading-[1.1]"
                : "text-2xl leading-snug md:text-[1.75rem]",
            !synced && "opacity-90",
            synced && (on ? "opacity-100" : "scale-[0.97] opacity-30 hover:opacity-60"),
            // 지금 줄에서 멀수록 흐릿하게 (가사 모드만, 움직임 줄이기 설정이면 안 해요)
            focus && synced && "[filter:blur(var(--blur))] motion-reduce:[filter:none]"
          )
          const style = focus && synced ? ({ "--blur": `${Math.min(distance, 4) * 0.7}px` } as React.CSSProperties) : undefined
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
              onClick={() => seek(line.time as number)}
              className={cls}
              style={style}
              aria-current={on ? "true" : undefined}
            >
              {content}
            </button>
          ) : (
            <p key={i} data-line={i} className={cls}>
              {content}
            </p>
          )
        })}
        <p className={cn("text-xs font-semibold text-muted-foreground/70", synced && "mt-6")}>
          가사 제공: LRCLIB
        </p>
      </div>
    </div>
  )
}
