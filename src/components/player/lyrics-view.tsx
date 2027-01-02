"use client"

import { type KeyboardEvent, type UIEvent, useCallback, useEffect, useMemo, useRef } from "react"

import { useT } from "@/lib/i18n/locale"
import { type Lyrics, splitUnspaced } from "@/lib/lyrics/format"
import { kana } from "@/lib/lyrics/reading/language"
import { cn } from "@/lib/utils"
import { Interlude, IntroDots, type LineRole, LyricLine, type LyricsVariant, ZERO_WIDTH_SPACE } from "./lyric-line"
import "./lyric-font.css"
import { useLyricReadings } from "./lyric-readings"
import { useLyricsDelay } from "./lyrics-delay"
import { usePlayer } from "./player-context"
import { useActiveLineScroll } from "./use-active-line-scroll"
import { INTRO_DOTS_SEC, useLyricsClock } from "./use-lyrics-clock"

/** SUIT has no accented letters. Songs that use them keep the app font, so no word mixes two fonts */
const ACCENTED_LATIN = /[\u00c0-\u024f\u0300-\u036f\u1e00-\u1eff]/

/** Opacity by distance from the current line. Lines further away are hidden */
const OPACITY = {
  panel: [1, 0.5, 0.38, 0.28, 0.2],
  side: [1, 0.5, 0.38, 0.28, 0.2],
  focus: [1, 0.44, 0.28, 0.16],
}

/** Lines further away are more out of focus, up to this many steps (globals.css) */
const MAX_DEPTH = 4

function lineRole(synced: boolean, index: number, active: number): LineRole {
  if (!synced) return "plain"
  if (index === active) return "active"
  return index < active ? "past" : "upcoming"
}

/** When the first line with text starts */
function firstLyricTime(lines: Lyrics["lines"]): number | null {
  return lines.find((line) => line.time !== null && !line.spacer && line.text)?.time ?? null
}

/** Arrow keys would push the box sideways, where the bigger current line sticks out, or fight the automatic scroll */
function blockArrowScroll(e: KeyboardEvent) {
  if (e.key.startsWith("Arrow")) e.preventDefault()
}

function keepLeft(e: UIEvent<HTMLElement>) {
  if (e.currentTarget.scrollLeft !== 0) e.currentTarget.scrollLeft = 0
}

/**
 * Lyrics that follow the song, like in Apple Music: the current line is bright and big and stays in the middle.
 * panel: the tab beside the cover / side: right half of the immersive mode / focus: the lyrics mode, the biggest
 */
export function LyricsView({
  lyrics,
  variant,
  className,
}: {
  lyrics: Lyrics
  variant: LyricsVariant
  className?: string
}) {
  const { current, isPlaying, readPlaybackTime, duration, seek } = usePlayer()
  const t = useT().nowPlaying
  const delay = useLyricsDelay()
  const boxRef = useRef<HTMLDivElement>(null)
  // Browsers without DRM play a 30-second preview from the middle of the song, so the times do not match
  const songLength = current?.durationSec ?? 0
  const preview = duration > 0 && songLength - duration > 5
  const lines = lyrics.lines
  const synced = lyrics.synced && !preview
  const startAt = useMemo(() => firstLyricTime(lines), [lines])
  const { active, introNear, words } = useLyricsClock({
    boxRef,
    lines,
    synced,
    readTime: readPlaybackTime,
    playing: isPlaying,
    delay,
    songLength,
    startAt,
  })

  // break-keep never wraps text without spaces, so mark where Japanese and Chinese lines may break
  const wrappable = useMemo(() => lines.map((line) => splitUnspaced(line.text).join(ZERO_WIDTH_SPACE)), [lines])

  // Japanese songs only: these glyph shapes would be wrong for Chinese lyrics
  const hasKana = useMemo(() => lines.some((line) => kana.test(line.text)), [lines])
  useEffect(() => {
    if (hasKana) import("@/assets/fonts/pretendard-jp/japanese.css").catch(() => {})
  }, [hasKana])
  const hasAccents = useMemo(() => lines.some((line) => ACCENTED_LATIN.test(line.text)), [lines])

  const readings = useLyricReadings(lyrics).readings
  const pauseAutoScroll = useActiveLineScroll(boxRef, active, readings)
  const seekToLine = useCallback((time: number) => seek(time + delay), [seek, delay])

  const big = variant !== "panel"
  const focus = variant === "focus"
  // Just before the first line the panel dims the waiting lines as much as the side view
  const opacities = OPACITY[introNear && !big ? "side" : variant]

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
          // np-lyrics-box shows past lines only while the mouse is over the box (globals.css)
          "np-lyrics-box min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:none]",
          // Wider than its place, so the glow and the bigger current line are not cut off at the sides
          "-mx-6 px-6",
          // Without times the first line starts at the top, so only its padding fades
          synced
            ? "[mask-image:linear-gradient(180deg,transparent_0%,#000_12%,#000_88%,transparent_100%)]"
            : "[mask-image:linear-gradient(180deg,transparent_0%,#000_1.5rem,#000_calc(100%-1.5rem),transparent_100%)]"
        )}
      >
        <div
          className={cn(
            "flex flex-col",
            focus ? "items-center" : "items-start",
            big ? "gap-6 md:gap-9" : "gap-5 md:gap-7",
            // Lets the first and the last line reach the middle
            synced ? (big ? "py-[42vh]" : "py-[36vh]") : "py-6"
          )}
        >
          {preview && lyrics.synced && (
            <p className="text-xs font-semibold text-muted-foreground">
              {t.previewLyrics}
            </p>
          )}
          {/* Stays as a past line once the lyrics start. Removing it would make every line jump */}
          {synced && startAt !== null && startAt > INTRO_DOTS_SEC && (
            <IntroDots
              until={startAt - 0.3}
              role={active < 0 ? "active" : "past"}
              opacity={opacities[active + 1] ?? 0}
              variant={variant}
            />
          )}
          {lines.map((line, i) => {
            const role = lineRole(synced, i, active)
            const steps = Math.abs(i - active)
            const shared = { index: i, role, opacity: opacities[steps] ?? 0, variant, onSeek: seekToLine }
            const depth = synced && steps > 0 ? Math.min(steps, MAX_DEPTH) : undefined
            return line.spacer ? (
              <Interlude key={i} {...shared} time={line.time} until={lines[i + 1]?.time ?? null} />
            ) : (
              <LyricLine
                key={i}
                {...shared}
                line={line}
                text={wrappable[i]}
                words={role === "active" ? words : undefined}
                reading={readings?.[i]}
                next={role === "upcoming" && steps === 1}
                depth={depth}
              />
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
