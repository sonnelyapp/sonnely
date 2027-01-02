"use client"

import { type CSSProperties, Fragment, memo, type MouseEvent } from "react"

import { useT } from "@/lib/i18n/locale"
import type { Lyrics, TimedWord } from "@/lib/lyrics/format"
import { cn } from "@/lib/utils"

export type LyricsVariant = "panel" | "side" | "focus"
/** plain: lyrics without times */
export type LineRole = "past" | "active" | "upcoming" | "plain"

/** Marks where text without spaces may wrap */
export const ZERO_WIDTH_SPACE = "\u200b"

/** Size of every line but the current one, which ACTIVE_SCALE makes bigger */
const LINE_SIZE = {
  panel: "text-[1.5rem] leading-[1.28] md:text-[1.75rem] lg:text-[1.95rem] lg:leading-[1.2]",
  side: "text-[1.4rem] leading-[1.25] md:text-[1.65rem] lg:text-[1.95rem] lg:leading-[1.2]",
  focus: "text-[1.55rem] leading-[1.25] md:text-[2.3rem] md:leading-[1.16] lg:text-[clamp(2.4rem,3.1vw,4rem)]",
}
const BACKGROUND_SIZE = {
  panel: "text-base leading-snug font-bold md:text-lg",
  side: "text-base leading-snug font-bold lg:text-xl",
  focus: "text-lg leading-snug font-bold md:text-2xl",
}
const ACTIVE_SCALE = { panel: 1.3, side: 1.38, focus: 1.5 }
/** Leaves room for ACTIVE_SCALE, so the current line is not cut off at the side */
const LINE_MAX_WIDTH = {
  panel: "max-w-[calc(100%/1.38)]",
  side: "max-w-[calc(100%/1.38)]",
  focus: "max-w-[calc(100%/1.5)]",
}

// No filter, translate3d or will-change here: on a Mac they show a box behind the text or blur the bigger line
function lineStyle(role: LineRole, opacity: number, variant: LyricsVariant): CSSProperties | undefined {
  if (role === "plain") return undefined
  if (role === "active") return { opacity: 1, transform: `scale(${ACTIVE_SCALE[variant]})`, zIndex: 2 }
  if (opacity > 0) return { opacity, transform: "none", zIndex: 0 }
  return {
    opacity: 0,
    transform: role === "past" ? "translateY(-0.5em)" : "translateY(0.6em)",
    pointerEvents: "none",
    zIndex: 0,
  }
}

/** A clicked line must not keep focus: it would get an outline and take the arrow keys from the player shortcuts */
const noFocusOnClick = (e: MouseEvent) => e.preventDefault()

/** Three dots that fill up during an interlude. use-lyrics-clock.ts fills them from the data attributes */
function InterludeDots({ from, until, big, live }: { from: number; until: number; big: boolean; live: boolean }) {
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

type LineProps = {
  index: number
  role: LineRole
  /** Of a line that is not the current one. 0 hides it */
  opacity: number
  variant: LyricsVariant
  /** Gets the time of the clicked line */
  onSeek: (time: number) => void
}

/** The dots before the first line */
export const IntroDots = memo(function IntroDots({
  until,
  role,
  opacity,
  variant,
}: Omit<LineProps, "index" | "onSeek"> & { until: number }) {
  const t = useT().nowPlaying
  const big = variant !== "panel"
  return (
    <div
      data-line="-1"
      data-role={role}
      className={cn(
        "np-lyric-line flex items-center",
        variant === "focus" ? "origin-center justify-center self-stretch" : "origin-left",
        "motion-reduce:transition-none",
        big ? "h-10 md:h-14" : "h-8"
      )}
      style={lineStyle(role, opacity, variant)}
      role="img"
      aria-label={t.interlude}
    >
      <InterludeDots from={0} until={until} big={big} live={role === "active"} />
    </div>
  )
})

/** A gap between lines. Shows dots when the lyrics have times */
export const Interlude = memo(function Interlude({
  index,
  time,
  until,
  role,
  opacity,
  variant,
  onSeek,
}: LineProps & { time: number | null; until: number | null }) {
  const t = useT().nowPlaying
  const on = role === "active"
  const big = variant !== "panel"
  const height = big ? "h-10 md:h-14" : "h-7"
  const style = lineStyle(role, opacity, variant)

  if (role === "plain" || time === null) {
    return (
      <div
        data-line={index}
        data-role={role}
        data-spacer=""
        className={cn("np-lyric-line", height)}
        style={style}
        aria-hidden
      />
    )
  }
  // Dots with until 0 never fill
  const fills = on && until !== null && until > time
  return (
    <button
      type="button"
      data-line={index}
      data-role={role}
      data-spacer=""
      onMouseDown={noFocusOnClick}
      onClick={() => onSeek(time)}
      className={cn(
        "np-lyric-line flex w-full items-center",
        variant === "focus" ? "origin-center justify-center" : "origin-left justify-start",
        "motion-reduce:transition-none",
        height
      )}
      style={style}
      title={t.seekSection}
      aria-label={t.interludeSeek}
      aria-current={on ? "true" : undefined}
    >
      <span className={cn("transition-opacity duration-500", on ? "opacity-100" : "opacity-25")}>
        <InterludeDots from={on ? time : 0} until={fills ? until - 0.3 : 0} big={big} live={on} />
      </span>
    </button>
  )
})

/** One line of text. Every prop must stay equal while the line looks the same, so that memo can skip it */
export const LyricLine = memo(function LyricLine({
  index,
  line,
  text,
  words,
  reading,
  role,
  next,
  depth,
  opacity,
  variant,
  onSeek,
}: LineProps & {
  line: Lyrics["lines"][number]
  /** line.text with ZERO_WIDTH_SPACE where it may wrap */
  text: string
  /** Only for the current line, which fills word by word */
  words: TimedWord[] | undefined
  reading: string | null | undefined
  /** The line right after the current one */
  next: boolean
  /** Steps away from the current line, for the blur */
  depth: number | undefined
}) {
  const t = useT().nowPlaying
  const on = role === "active"
  const focus = variant === "focus"
  const { time } = line
  const style = lineStyle(role, opacity, variant)
  const className = cn(
    "np-lyric-line relative block bg-transparent tracking-tight break-keep",
    LINE_MAX_WIDTH[variant],
    focus ? "origin-center text-center" : "origin-left text-left",
    "motion-reduce:transition-none motion-reduce:!translate-y-0 motion-reduce:!scale-100",
    on ? "font-extrabold" : "font-bold",
    line.background ? BACKGROUND_SIZE[variant] : LINE_SIZE[variant],
    on && "np-lyric-active",
    on && focus && "np-lyric-spotlight",
    next && "np-lyric-next",
    role === "plain" && "opacity-90"
  )

  // data-glow draws a soft copy of the word behind it (.np-glow in globals.css)
  const original =
    words?.map((word, i) => (
      <Fragment key={i}>
        {i > 0 && (word.joined ? ZERO_WIDTH_SPACE : " ")}
        <span className="np-glow" data-glow={word.text}>
          <span data-w className="np-word">
            {word.text}
          </span>
        </span>
      </Fragment>
    )) ?? text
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

  if (role === "plain" || time === null) {
    return (
      <p data-line={index} data-role={role} data-depth={depth} className={className} style={style}>
        {content}
      </p>
    )
  }
  return (
    <button
      type="button"
      data-line={index}
      data-role={role}
      data-depth={depth}
      onMouseDown={noFocusOnClick}
      onClick={() => onSeek(time)}
      className={className}
      style={style}
      title={t.seekSection}
      aria-label={`${line.text} — ${t.seekSection}`}
      aria-current={on ? "true" : undefined}
    >
      {content}
    </button>
  )
})
