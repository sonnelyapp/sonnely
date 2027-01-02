"use client"

import { type CSSProperties, type ReactNode, useEffect, useRef } from "react"

import { useT } from "@/lib/i18n/locale"
import type { Lyrics } from "@/lib/lyrics/format"
import { textWidth } from "@/lib/lyrics/phrases"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { FullscreenButton } from "../glass/fullscreen-button"
import glass from "../glass/glass.module.css"
import { coverTones } from "../glass/tones"
import { SeekLine, Transport } from "../glass/transport"
import { VolumePill } from "../glass/volume-pill"
import { useLyricsDelay } from "../lyrics-delay"
import { usePlayer } from "../player-context"
import { useCoverColors } from "../use-cover-colors"
import type { LyricsState } from "../use-lyrics"
import styles from "./black-stage.module.css"

/** Letters start a little early, so they are sharp when the word is heard */
const LEAD_SEC = 0.12
/** A word forms within this time, however long it is held */
const FORM_SEC = 0.5

/** Lyrics that can follow the song, or the reason why there are none */
export function useSungLines(
  track: Track,
  { lyrics, instrumental }: LyricsState
): { lines: Lyrics["lines"]; note: string | null } {
  const { duration } = usePlayer()
  const t = useT().nowPlaying
  // Browsers without DRM play a 30-second preview from the middle of the song, so the times do not match
  const preview = duration > 0 && track.durationSec - duration > 5
  if (lyrics === undefined) return { lines: NO_LINES, note: t.findingLyrics }
  if (!lyrics?.synced) return { lines: NO_LINES, note: instrumental ? t.instrumental : t.noLyrics }
  return preview ? { lines: NO_LINES, note: t.previewLyrics } : { lines: lyrics.lines, note: null }
}
const NO_LINES: Lyrics["lines"] = []

/** Calls tick with the lyric time: on every frame while the song plays, now and then while it is paused */
export function useLyricLoop(playing: boolean, tick: (time: number) => void) {
  const { readPlaybackTime } = usePlayer()
  const delay = useLyricsDelay()
  const latest = useRef(tick)
  useEffect(() => {
    latest.current = tick
  })
  useEffect(() => {
    const run = () => latest.current(readPlaybackTime() - delay + LEAD_SEC)
    if (!playing) {
      // A paused song only moves when the user seeks
      run()
      const timer = window.setInterval(run, 200)
      return () => window.clearInterval(timer)
    }
    let frame = 0
    const loop = () => {
      run()
      frame = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(frame)
  }, [playing, delay, readPlaybackTime])
}

/** When each letter of a word appears */
export function letterTimes(word: { text: string; start: number; end: number }): { char: string; at: number }[] {
  const chars = Array.from(word.text)
  const form = Math.min(FORM_SEC, word.end - word.start)
  return chars.map((char, k) => ({ char, at: word.start + (form * k) / chars.length }))
}

/** Letters are switched on directly in the DOM, React only redraws for a new line */
export function switchOn(elements: NodeListOf<HTMLElement> | undefined, time: number) {
  elements?.forEach((el) => el.toggleAttribute("data-in", Number(el.dataset.at) <= time))
}

/** Hides the song title, without lifting the state that changes with every line */
export function HideTitle({ when }: { when: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const title = ref.current?.closest("[data-stage]")?.querySelector("[data-title]")
    title?.toggleAttribute("data-hidden", when)
    // The next song may have no lyrics, and then only the title is left
    return () => title?.removeAttribute("data-hidden")
  }, [when])
  return <span ref={ref} hidden />
}

/** A black screen for lyrics. The title shows while there are none, the buttons only while the mouse moves */
export function BlackStage({
  track,
  note,
  idle,
  children,
}: {
  track: Track
  /** Under the title, in place of the artist */
  note: string | null
  idle: boolean
  children: ReactNode
}) {
  const tones = coverTones(useCoverColors(track))
  return (
    <div
      data-stage
      data-idle={idle ? "" : undefined}
      className={styles.stage}
      style={{ "--strong": tones.strong, "--soft": tones.soft } as CSSProperties}
    >
      <div
        data-title
        className={styles.title}
        style={{ "--width": Math.min(13, textWidth(track.title) + 0.5) } as CSSProperties}
      >
        <b>{track.title}</b>
        <span>{note ?? track.artistName}</span>
      </div>
      {children}

      <div
        className={cn(
          styles.hideable,
          glass.scale,
          "absolute top-1/2 right-5 z-10 flex -translate-y-1/2 items-center gap-3 md:right-9"
        )}
      >
        <div className={cn(glass.side, "hidden md:block")}>
          <Transport vertical />
        </div>
        <div className={cn(glass.stack, glass.side, "hidden md:flex")}>
          <VolumePill />
          <FullscreenButton />
        </div>
      </div>

      <div className={cn(styles.foot, glass.scale)}>
        <p className={styles.credit}>
          {track.title} · {track.artistName}
        </p>
        <div className={cn(styles.hideable, "z-10 flex flex-col items-center gap-4")}>
          <SeekLine className="w-[min(86vw,24rem)]" />
          <div className="md:hidden">
            <Transport />
          </div>
        </div>
      </div>
    </div>
  )
}
