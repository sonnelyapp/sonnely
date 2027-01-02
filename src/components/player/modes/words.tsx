"use client"

import { type CSSProperties, Fragment, memo, useEffect, useMemo, useRef, useState } from "react"

import { useT } from "@/lib/i18n/locale"
import { buildPhrases, type Phrase, phraseIndexAt, textWidth } from "@/lib/lyrics/phrases"
import { cn } from "@/lib/utils"
import { Actions, KeepAwakeButton, FullscreenButton } from "../glass/actions"
import glass from "../glass/glass.module.css"
import { type LyricIcon, lyricIcon } from "../glass/lyric-icons"
import { coverTones } from "../glass/tones"
import { SeekLine, Transport } from "../glass/transport"
import { VolumePill } from "../glass/volume-pill"
import { useLyricsDelay } from "../lyrics-delay"
import { usePlayer } from "../player-context"
import { useCoverColors } from "../use-cover-colors"
import type { ModeProps } from "./types"
import styles from "./words.module.css"

/** Letters start a little early, so they are sharp when the word is heard */
const LEAD_SEC = 0.12
/** A word forms within this time, however long it is held */
const FORM_SEC = 0.5
/** The last phrase fades when nothing is sung for this long */
const REST_SEC = 2.6
/** Sideways place of a phrase, in turn, so the lines do not stack like a list */
const SHIFTS = ["-3.5vw", "2.5vw", "-1.5vw", "4vw", "0vw"]

type Letter = { char: string; at: number; ink: string }
type Piece = { joined: boolean; icon: LyricIcon | undefined; at: number; letters: Letter[] }

/** Colors run from the full cover color on the left to the pale one */
function layOut(phrase: Phrase, withIcon: boolean): Piece[] {
  const count = phrase.words.reduce((sum, word) => sum + word.text.length, 0)
  let seen = 0
  let used = !withIcon
  return phrase.words.map((word) => {
    const chars = Array.from(word.text)
    const form = Math.min(FORM_SEC, word.end - word.start)
    const icon = used ? undefined : lyricIcon(word.text)
    if (icon) used = true
    return {
      joined: word.joined,
      icon,
      at: word.start,
      letters: chars.map((char, k) => {
        const pale = Math.min(100, Math.round((seen++ / Math.max(3, count * 0.5)) * 100))
        return {
          char,
          at: word.start + (form * k) / chars.length,
          ink: `color-mix(in oklab, var(--soft) ${pale}%, var(--strong))`,
        }
      }),
    }
  })
}

/** At most one icon in every other phrase, so they stay special */
function pickIconPhrases(phrases: Phrase[]): boolean[] {
  const picked: boolean[] = []
  for (const phrase of phrases) picked.push(!picked.at(-1) && phrase.words.some((word) => lyricIcon(word.text)))
  return picked
}

/** In ems. Very short phrases stop growing at some point */
const lineWidth = (phrase: Phrase, withIcon: boolean) => Math.max(3.4, phrase.width + (withIcon ? 1.15 : 0))

const PhraseLine = memo(function PhraseLine({
  phrase,
  index,
  role,
  resting,
  withIcon,
}: {
  phrase: Phrase
  index: number
  role: "now" | "past" | "gone"
  resting: boolean
  withIcon: boolean
}) {
  const pieces = useMemo(() => layOut(phrase, withIcon), [phrase, withIcon])
  return (
    <p
      data-phrase={index}
      data-role={role}
      data-rest={resting ? "" : undefined}
      aria-hidden
      className={styles.line}
      style={{ "--width": lineWidth(phrase, withIcon), "--shift": SHIFTS[index % SHIFTS.length] } as CSSProperties}
    >
      {pieces.map((piece, i) => (
        <Fragment key={i}>
          {i > 0 && !piece.joined && <span className={styles.space} />}
          {piece.icon && (
            <svg viewBox="0 0 256 256" fill="currentColor" data-at={piece.at} className={styles.icon}>
              {piece.icon.map((shape, k) => (
                <path key={k} {...shape} />
              ))}
            </svg>
          )}
          {piece.letters.map((letter, k) => (
            <span
              key={k}
              data-at={letter.at}
              className={styles.letter}
              style={{ "--ink": letter.ink } as CSSProperties}
            >
              {letter.char}
            </span>
          ))}
        </Fragment>
      ))}
    </p>
  )
})

/** Follows the song. Letters are switched on directly in the DOM, React only redraws for a new phrase */
function Phrases({ phrases, playing }: { phrases: Phrase[]; playing: boolean }) {
  const { readPlaybackTime } = usePlayer()
  const delay = useLyricsDelay()
  const boxRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(-1)
  const [resting, setResting] = useState(false)

  useEffect(() => {
    let frame = 0
    let timer = 0
    const tick = () => {
      const t = readPlaybackTime() - delay + LEAD_SEC
      const now = phraseIndexAt(phrases, t)
      setIndex(now)
      setResting(now >= 0 && t > phrases[now].end + REST_SEC)
      boxRef.current?.querySelectorAll<HTMLElement>('[data-role="now"] [data-at]').forEach((el) => {
        el.toggleAttribute("data-in", Number(el.dataset.at) <= t)
      })
    }
    const loop = () => {
      tick()
      frame = requestAnimationFrame(loop)
    }
    // A paused song only moves when the user seeks
    if (playing) loop()
    else {
      tick()
      timer = window.setInterval(tick, 200)
    }
    return () => {
      cancelAnimationFrame(frame)
      window.clearInterval(timer)
    }
  }, [phrases, playing, delay, readPlaybackTime])

  const withIcon = useMemo(() => pickIconPhrases(phrases), [phrases])

  return (
    <div ref={boxRef} className={styles.lines} style={{ "--now-width": phrases[index] ? lineWidth(phrases[index], withIcon[index]) : 6 } as CSSProperties}>
      {[index - 2, index - 1, index].map(
        (i) =>
          phrases[i] && (
            <PhraseLine
              key={i}
              index={i}
              phrase={phrases[i]}
              withIcon={withIcon[i]}
              role={i === index ? "now" : i === index - 1 ? "past" : "gone"}
              resting={resting}
            />
          )
      )}
      <IntroWatcher hidden={index >= 0 && !resting} />
    </div>
  )
}

/** Tells the title whether lyrics are on the screen, without lifting the state that changes with every phrase */
function IntroWatcher({ hidden }: { hidden: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const title = ref.current?.closest("[data-words]")?.querySelector("[data-title]")
    title?.toggleAttribute("data-hidden", hidden)
  }, [hidden])
  return <span ref={ref} hidden />
}

/** Words: a black screen where the lyrics come into focus letter by letter as they are sung */
export function WordsLayout({ track, lyrics: { lyrics, instrumental }, playing, idle }: ModeProps) {
  const { duration } = usePlayer()
  const t = useT().nowPlaying
  const tones = coverTones(useCoverColors(track))
  // Browsers without DRM play a 30-second preview from the middle of the song, so the times do not match
  const preview = duration > 0 && track.durationSec - duration > 5
  const phrases = useMemo(
    () => (lyrics?.synced && !preview ? buildPhrases(lyrics.lines, track.durationSec) : []),
    [lyrics, preview, track.durationSec]
  )
  const note =
    phrases.length > 0
      ? null
      : lyrics === undefined
        ? t.findingLyrics
        : lyrics?.synced && preview
          ? t.previewLyrics
          : instrumental
            ? t.instrumental
            : t.noLyrics

  return (
    <div
      data-words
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
      {phrases.length > 0 && <Phrases key={track.id} phrases={phrases} playing={playing} />}

      <div className={cn(styles.hideable, glass.scale, "absolute top-1/2 right-5 z-10 flex -translate-y-1/2 items-center gap-3 md:right-9")}>
        <div className="hidden md:block">
          <Transport vertical />
        </div>
        <div className={cn(glass.stack, "hidden md:flex")}>
          <VolumePill />
          <KeepAwakeButton />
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
          <Actions />
        </div>
      </div>
    </div>
  )
}
