"use client"

import { type CSSProperties, Fragment, memo, useLayoutEffect, useMemo, useRef, useState } from "react"

import { buildMessages, type Message } from "@/lib/lyrics/messages"
import { phraseIndexAt } from "@/lib/lyrics/phrases"
import { useReducedMotion } from "../use-reduced-motion"
import { BlackStage, HideTitle, letterTimes, switchOn, useLyricLoop, useSungLines } from "./black-stage"
import styles from "./messages.module.css"
import type { ModeProps } from "./types"

/** Older bubbles have faded out at the top by then */
const KEEP = 7
/** The three dots show before a line that follows a rest */
const TYPING_SEC = 2.4
const REST_SEC = 2.6

function isTyping(messages: Message[], index: number, t: number): boolean {
  const next = messages[index + 1]
  const end = messages[index]?.end ?? 0
  return next !== undefined && next.start - end > REST_SEC && t > end + 0.4 && next.start - t < TYPING_SEC
}

function Tail() {
  return (
    <svg viewBox="0 0 110 100" aria-hidden className={styles.tail}>
      <path d="M0 5H78C78 50 86 80 107 96.5C109 98.2 108 100 105.5 100C80 100 58 94 46 85C34 91 20 94 0 95.2Z" />
    </svg>
  )
}

const Bubble = memo(function Bubble({ message, index, tail }: { message: Message; index: number; tail: boolean }) {
  return (
    <div data-message={index} data-mine={message.mine ? "" : undefined} data-tail={tail ? "" : undefined} className={styles.row}>
      <p className={styles.bubble}>
        {message.words.map((word, i) => (
          <Fragment key={i}>
            {i > 0 && !word.joined && " "}
            <span className={styles.word}>
              {letterTimes(word).map(({ char, at }, k) => (
                <span key={k} data-at={at} className={styles.letter}>
                  {char}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
        <Tail />
      </p>
    </div>
  )
})

function Chat({ messages, playing }: { messages: Message[]; playing: boolean }) {
  const reduce = useReducedMotion()
  const listRef = useRef<HTMLDivElement>(null)
  /** How far each bubble was from the bottom */
  const places = useRef(new Map<string, number>())
  const [index, setIndex] = useState(-1)
  const [typing, setTyping] = useState(false)

  useLyricLoop(playing, (t) => {
    const now = phraseIndexAt(messages, t)
    setIndex(now)
    setTyping(isTyping(messages, now, t))
    switchOn(listRef.current?.querySelectorAll<HTMLElement>("[data-at]"), t)
  })

  // A new bubble pushes the others up. Runs add to each other, so quick lines stay smooth
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const before = places.current
    places.current = new Map()
    let push = 0
    for (const row of list.querySelectorAll<HTMLElement>("[data-message]")) {
      const key = row.dataset.message ?? ""
      const place = list.offsetHeight - row.offsetTop
      places.current.set(key, place)
      push = place - (before.get(key) ?? place)
    }
    if (push === 0 || reduce) return
    list.animate([{ transform: `translateY(${push}px)` }, { transform: "translateY(0)" }], {
      duration: 520,
      easing: "cubic-bezier(0.22, 0.9, 0.24, 1)",
      composite: "add",
    })
  }, [index, typing, reduce])

  const first = Math.max(0, index - KEEP + 1)
  const next = typing ? messages[index + 1] : undefined
  return (
    <div aria-hidden className={styles.chat}>
      <div ref={listRef} className={styles.list}>
        {messages.slice(first, index + 1).map((message, k) => {
          const at = first + k
          const after = at < index ? messages[at + 1] : next
          return <Bubble key={at} index={at} message={message} tail={after?.mine !== message.mine} />
        })}
        {next && (
          <div key="typing" data-mine={next.mine ? "" : undefined} data-tail="" className={styles.row}>
            <div className={styles.bubble}>
              <span className={styles.dots}>
                {[0, 1, 2].map((i) => (
                  <i key={i} style={{ "--i": i } as CSSProperties} />
                ))}
              </span>
              <Tail />
            </div>
          </div>
        )}
      </div>
      <HideTitle when={index >= 0 || typing} />
    </div>
  )
}

/** Messages: the lyrics arrive as a chat, and each bubble fills with words as they are sung */
export function MessagesLayout({ track, lyrics, playing, idle }: ModeProps) {
  const { lines, note } = useSungLines(track, lyrics)
  const messages = useMemo(() => buildMessages(lines, track.durationSec), [lines, track.durationSec])
  return (
    <BlackStage track={track} note={note} idle={idle}>
      {messages.length > 0 && <Chat key={track.id} messages={messages} playing={playing} />}
    </BlackStage>
  )
}
