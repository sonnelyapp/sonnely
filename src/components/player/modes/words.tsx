"use client"

import { type CSSProperties, Fragment, memo, useMemo, useRef, useState } from "react"

import { buildPhrases, type Phrase, phraseIndexAt } from "@/lib/lyrics/phrases"
import type { LyricIcon } from "../glass/lyric-icon-paths"
import { lyricIcon } from "../glass/lyric-icons"
import { BlackStage, HideTitle, letterTimes, switchOn, useLyricLoop, useSungLines } from "./black-stage"
import type { ModeProps } from "./types"
import styles from "./words.module.css"

/** The last phrase fades when nothing is sung for this long */
const REST_SEC = 2.6
/** Sideways place of a phrase, in turn, so the lines do not stack like a list */
const SHIFTS = ["-3.5vw", "2.5vw", "-1.5vw", "4vw", "0vw"]

type Letter = { char: string; at: number; ink: string }
/** Which word of a phrase gets an icon */
type Picked = { word: number; shapes: LyricIcon }
type Piece = { joined: boolean; icon: LyricIcon | undefined; at: number; letters: Letter[] }

/** Colors run from the full cover color on the left to the pale one */
function layOut(phrase: Phrase, icon: Picked | undefined): Piece[] {
  const count = phrase.words.reduce((sum, word) => sum + word.text.length, 0)
  let seen = 0
  return phrase.words.map((word, i) => {
    return {
      joined: word.joined,
      icon: icon?.word === i ? icon.shapes : undefined,
      at: word.start,
      letters: letterTimes(word).map(({ char, at }) => {
        const pale = Math.min(100, Math.round((seen++ / Math.max(3, count * 0.5)) * 100))
        return { char, at, ink: `color-mix(in oklab, var(--soft) ${pale}%, var(--strong))` }
      }),
    }
  })
}

/** At most one icon in every other phrase, and never one of the last three again, so they stay special */
function pickIcons(phrases: Phrase[]): (Picked | undefined)[] {
  const words = phrases.flatMap((phrase) => phrase.words.map((word) => word.text))
  const picked: (Picked | undefined)[] = []
  const names: string[] = []
  let first = 0
  for (const phrase of phrases) {
    let found: Picked | undefined
    for (let i = 0; i < phrase.words.length && !found && !picked.at(-1); i++) {
      const icon = lyricIcon(words[first + i], words[first + i - 1], words[first + i + 1])
      if (!icon || names.slice(-3).includes(icon.name)) continue
      found = { word: i, shapes: icon.shapes }
      names.push(icon.name)
    }
    picked.push(found)
    first += phrase.words.length
  }
  return picked
}

/** In ems. Very short phrases stop growing at some point */
const lineWidth = (phrase: Phrase, icon: Picked | undefined) => Math.max(3.4, phrase.width + (icon ? 1.15 : 0))

const PhraseLine = memo(function PhraseLine({
  phrase,
  index,
  role,
  resting,
  icon,
}: {
  phrase: Phrase
  index: number
  role: "now" | "past" | "gone"
  resting: boolean
  icon: Picked | undefined
}) {
  const pieces = useMemo(() => layOut(phrase, icon), [phrase, icon])
  return (
    <p
      data-phrase={index}
      data-role={role}
      data-rest={resting ? "" : undefined}
      aria-hidden
      className={styles.line}
      style={{ "--width": lineWidth(phrase, icon), "--shift": SHIFTS[index % SHIFTS.length] } as CSSProperties}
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

function Phrases({ phrases, playing }: { phrases: Phrase[]; playing: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(-1)
  const [resting, setResting] = useState(false)

  useLyricLoop(playing, (t) => {
    const now = phraseIndexAt(phrases, t)
    setIndex(now)
    setResting(now >= 0 && t > phrases[now].end + REST_SEC)
    switchOn(boxRef.current?.querySelectorAll<HTMLElement>('[data-role="now"] [data-at]'), t)
  })

  const icons = useMemo(() => pickIcons(phrases), [phrases])

  return (
    <div ref={boxRef} className={styles.lines} style={{ "--now-width": phrases[index] ? lineWidth(phrases[index], icons[index]) : 6 } as CSSProperties}>
      {[index - 2, index - 1, index].map(
        (i) =>
          phrases[i] && (
            <PhraseLine
              key={i}
              index={i}
              phrase={phrases[i]}
              icon={icons[i]}
              role={i === index ? "now" : i === index - 1 ? "past" : "gone"}
              resting={resting}
            />
          )
      )}
      <HideTitle when={index >= 0 && !resting} />
    </div>
  )
}

/** Words: a black screen where the lyrics come into focus letter by letter as they are sung */
export function WordsLayout({ track, lyrics, playing, idle }: ModeProps) {
  const { lines, note } = useSungLines(track, lyrics)
  const phrases = useMemo(() => buildPhrases(lines, track.durationSec), [lines, track.durationSec])
  return (
    <BlackStage track={track} note={note} idle={idle}>
      {phrases.length > 0 && <Phrases key={track.id} phrases={phrases} playing={playing} />}
    </BlackStage>
  )
}
