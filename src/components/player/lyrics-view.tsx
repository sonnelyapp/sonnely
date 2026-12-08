"use client"

import { useEffect, useRef, useState } from "react"

import { type Lyrics, activeLineIndex, lineProgress } from "@/lib/lyrics/format"
import { cn } from "@/lib/utils"
import { usePlayer } from "./player-provider"

/** 손으로 스크롤하면 잠깐 동안은 자동 스크롤을 멈춰요 */
const MANUAL_SCROLL_PAUSE_MS = 3000

/** MusicKit이 소리를 내는 오디오 요소 (MusicKit 내부 이름이라 바뀌면 아래에서 대신 정수 초를 써요) */
const MEDIA_ELEMENT_ID = "apple-music-player"
const TICK_MS = 100

/**
 * 재생 위치 (초, 소수점까지).
 * MusicKit이 알려주는 위치는 정수 초라서 가사가 최대 1초까지 늦게 넘어가요.
 * 가사를 보는 동안만 오디오 요소의 위치를 0.1초마다 읽어요.
 */
function usePrecisePosition(fallback: number, playing: boolean): number {
  const [precise, setPrecise] = useState<number | null>(null)

  useEffect(() => {
    const read = () => {
      const el = document.getElementById(MEDIA_ELEMENT_ID)
      setPrecise(el instanceof HTMLMediaElement && Number.isFinite(el.currentTime) ? el.currentTime : null)
    }
    read()
    if (!playing) return
    const timer = window.setInterval(read, TICK_MS)
    return () => window.clearInterval(timer)
    // 멈춘 동안 위치를 옮기면(fallback이 바뀌면) 한 번 다시 읽어요
  }, [playing, fallback])

  // 오디오 요소를 못 찾았거나 곡이 막 바뀌어 크게 어긋나면 MusicKit 값을 써요
  return precise !== null && Math.abs(precise - fallback) < 2 ? precise : fallback
}

/**
 * 재생 위치에 맞춰 지금 줄이 밝아지고 화면 가운데로 따라가는 가사.
 * panel: 재생 화면 오른쪽 탭 / focus: 가사 모드 (크게, 글자에 색이 차올라요)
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
  const preview = duration > 0 && (current?.durationSec ?? 0) - duration > 5
  const lines = lyrics.lines
  const synced = lyrics.synced && !preview
  const active = synced ? activeLineIndex(lines, position) : -1
  const progress = active >= 0 ? lineProgress(lines, active, position, current?.durationSec ?? 0) : 0

  useEffect(() => {
    const box = boxRef.current
    if (!box || active < 0 || Date.now() < manualUntil.current) return
    const el = box.querySelector<HTMLElement>(`[data-line="${active}"]`)
    if (!el) return
    box.scrollTo({ top: el.offsetTop - box.clientHeight * 0.35, behavior: "smooth" })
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
        "[mask-image:linear-gradient(180deg,transparent,#000_12%,#000_80%,transparent)]",
        className
      )}
    >
      <div
        className={cn(
          "flex flex-col",
          focus ? "gap-5 md:gap-7" : "gap-3",
          // 시간을 맞춘 가사는 첫 줄·마지막 줄도 가운데까지 올 수 있게 위아래 여백을 둬요
          synced ? (focus ? "py-[30vh]" : "py-[40%]") : "py-6"
        )}
      >
        {preview && lyrics.synced && (
          <p className="text-xs font-semibold text-muted-foreground">
            미리듣기 중이라 가사가 노래에 맞춰 넘어가지 않아요.
          </p>
        )}
        {lines.map((line, i) => {
          const state = !synced ? "plain" : i === active ? "on" : i < active ? "past" : "next"
          const text =
            focus && state === "on" ? (
              <span className="np-karaoke" style={{ "--lp": `${Math.round(progress * 100)}%` } as React.CSSProperties}>
                {line.text}
              </span>
            ) : (
              line.text
            )
          const cls = cn(
            "w-full text-left font-extrabold tracking-tight transition-[opacity,transform] duration-300",
            focus ? "text-3xl leading-snug md:text-5xl md:leading-tight" : "text-xl leading-snug md:text-2xl",
            state === "plain" && (focus ? "opacity-90" : "text-lg font-bold opacity-90 md:text-xl"),
            state === "on" && "opacity-100",
            state === "past" && "opacity-25",
            state === "next" && "opacity-40",
            synced && state !== "on" && "hover:opacity-70"
          )
          return synced && line.time !== null ? (
            <button
              key={i}
              type="button"
              data-line={i}
              onClick={() => seek(line.time as number)}
              className={cls}
              aria-current={state === "on" ? "true" : undefined}
            >
              {text}
            </button>
          ) : (
            <p key={i} data-line={i} className={cls}>
              {text}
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
