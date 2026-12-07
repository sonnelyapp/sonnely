"use client"

import { useEffect, useRef } from "react"

import { type Lyrics, activeLineIndex, lineProgress } from "@/lib/lyrics/format"
import { cn } from "@/lib/utils"
import { usePlayer } from "./player-provider"

/** 손으로 스크롤하면 잠깐 동안은 자동 스크롤을 멈춰요 */
const MANUAL_SCROLL_PAUSE_MS = 3000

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
  const { current, position, seek } = usePlayer()
  const boxRef = useRef<HTMLDivElement>(null)
  const manualUntil = useRef(0)
  const { lines, synced } = lyrics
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
      </div>
    </div>
  )
}
