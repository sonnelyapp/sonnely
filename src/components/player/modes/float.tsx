"use client"

import { type CSSProperties, Fragment, memo, useMemo, useRef, useState } from "react"

import { buildFlight, cameraAt, ease, type Flight, type Place, placeOf } from "@/lib/lyrics/flight"
import { buildPhrases, type Phrase, phraseIndexAt, textWidth } from "@/lib/lyrics/phrases"
import { useReducedMotion } from "../use-reduced-motion"
import { BlackStage, HideTitle, switchOn, useLyricLoop, useSungLines } from "./black-stage"
import styles from "./float.module.css"
import type { ModeProps } from "./types"

/** In ems. Mostly a whole lyric line, in two or three rows */
const PHRASE_WIDTH = 15
const ROW_WIDTH = 6.6
/** A word held this long is drawn larger than the others */
const HELD_SEC = 0.55
/** The song title comes back in a rest this long */
const TITLE_REST_SEC = 6
const DUST = 110
/** The dust repeats after this many phrases, and after this many screens sideways */
const DUST_DEPTH = 3
const DUST_SPREAD = 4

type Camera = Place & { depth: number }

/** About 1 in focus, smaller far away, larger when the camera flies past */
const zoomAt = (ahead: number) => 0.9 / Math.max(0.08, 1 + 1.2 * ahead)
const wrap = (x: number, size: number) => x - Math.floor(x / size) * size

/** From the middle of the screen, in pixels */
function project(x: number, y: number, zoom: number, camera: Camera, width: number, height: number) {
  const roll = (-camera.tilt * 0.6 * Math.PI) / 180
  const sx = (x - camera.x) * width * zoom
  const sy = (y - camera.y) * height * zoom
  return { x: sx * Math.cos(roll) - sy * Math.sin(roll), y: sx * Math.sin(roll) + sy * Math.cos(roll) }
}

function heldWord(phrase: Phrase): number {
  const lengths = phrase.words.map((word) => word.end - word.start)
  const longest = Math.max(...lengths)
  const usual = lengths.reduce((a, b) => a + b, 0) / lengths.length
  const index = lengths.indexOf(longest)
  const fits = textWidth(phrase.words[index].text) < 4.6
  return fits && longest > HELD_SEC && longest > usual * 1.5 ? index : -1
}

const Words = memo(function Words({ phrase, held }: { phrase: Phrase; held: number }) {
  return phrase.words.map((word, i) => {
    const pale = 35 + Math.round((65 * i) / Math.max(1, phrase.words.length - 1))
    const ink = i === held ? "var(--strong)" : `color-mix(in oklab, var(--soft) ${pale}%, var(--strong))`
    return (
      <Fragment key={i}>
        {i > 0 && !word.joined && " "}
        <span
          data-at={word.start}
          data-held={i === held ? "" : undefined}
          className={styles.word}
          style={{ "--ink": ink } as CSSProperties}
        >
          {word.text}
        </span>
      </Fragment>
    )
  })
})

/** The soft copy shows where the phrase is while it is far away, the sharp one only the words already sung */
const FloatingPhrase = memo(function FloatingPhrase({ phrase, index }: { phrase: Phrase; index: number }) {
  const held = heldWord(phrase)
  const width = phrase.width + (held < 0 ? 0 : textWidth(phrase.words[held].text) * 0.36)
  const rows = Math.ceil(width / ROW_WIDTH)
  const size = { "--width": rows > 1 ? 7.2 : width + 0.3, "--rows": rows * 1.12 } as CSSProperties
  return (
    <div data-phrase={index} className={styles.phrase} style={size}>
      <p className={styles.soft}>
        <Words phrase={phrase} held={held} />
      </p>
      <p className={styles.sharp}>
        <Words phrase={phrase} held={held} />
      </p>
    </div>
  )
})

/** Shrinks phrases with a very long word. Measured again only when the window has a new size */
function fitOf(el: HTMLElement, width: number, height: number): number {
  const size = `${width}x${height}`
  if (el.dataset.size !== size) {
    el.dataset.size = size
    el.dataset.fit = String(Math.min(1, (width * 0.84) / el.scrollWidth, (height * 0.7) / el.offsetHeight))
  }
  return Number(el.dataset.fit)
}

function drawPhrases(box: HTMLElement, flight: Flight, camera: Camera, t: number, still: boolean) {
  const width = box.clientWidth
  const height = box.clientHeight
  const elements = [...box.querySelectorAll<HTMLElement>("[data-phrase]")]
  const fits = elements.map((el) => fitOf(el, width, height))
  elements.forEach((el, k) => {
    const index = Number(el.dataset.phrase)
    const ahead = index - camera.depth
    const passed = Math.max(0, -ahead - 0.14)
    const sharp = 1 - ease((passed - 0.04) / 0.32)
    const near = ahead > 0.14 ? 0.34 - 0.2 * ease((ahead - 0.9) / 1) : 0.24 + 0.4 * ease(passed / 0.24)
    const soft = near * (1 - ease((ahead - 1.7) / 0.8)) * (1 - ease((passed - 0.18) / 0.26))
    const [softCopy, sharpCopy] = el.children as unknown as HTMLElement[]
    softCopy.style.opacity = soft.toFixed(3)
    sharpCopy.style.opacity = sharp.toFixed(3)
    if (still) {
      el.style.opacity = (1 - ease(Math.abs(ahead) / 0.4)).toFixed(3)
      el.style.transform = `translate(-50%, -50%) scale(${fits[k]})`
      return
    }
    const zoom = zoomAt(ahead)
    const place = placeOf(flight, index)
    const bobX = Math.sin(t * 0.5 + index * 2.1) * 0.007
    const bobY = Math.cos(t * 0.43 + index * 1.3) * 0.011
    const at = project(place.x + bobX, place.y + bobY, zoom, camera, width, height)
    const turn = place.tilt - camera.tilt * 0.6 + Math.sin(t * 0.37 + index) * 0.7
    el.style.opacity = soft + sharp > 0.01 ? "1" : "0"
    el.style.transform = `translate(-50%, -50%) translate(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px) rotate(${turn.toFixed(3)}deg) scale(${(zoom * fits[k]).toFixed(4)})`
  })
}

/** Spread evenly without a pattern the eye can see */
const SPECKS = Array.from({ length: DUST }, (_, i) => ({
  x: ((i * 0.7548776) % 1) * DUST_SPREAD,
  y: ((i * 0.5698402) % 1) * DUST_SPREAD,
  depth: ((i * 0.6180339) % 1) * DUST_DEPTH,
  size: 2 + ((i * 0.3819) % 1) ** 3 * 6,
}))
type Point = { x: number; y: number }
type Dust = { points: Point[]; color: string; colorReadAt: number }

/** Dust makes the flight visible between phrases. Each speck is a line from where it was one frame ago */
function drawDust(canvas: HTMLCanvasElement, camera: Camera, dust: Dust) {
  const context = canvas.getContext("2d")
  if (!context) return
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  // The color of the cover changes at most once a song
  const now = performance.now()
  if (now - dust.colorReadAt > 400) {
    dust.color = getComputedStyle(canvas).color
    dust.colorReadAt = now
  }
  const before = dust.points
  context.clearRect(0, 0, width, height)
  context.strokeStyle = dust.color
  context.lineCap = "round"
  dust.points = SPECKS.map((speck, i) => {
    const ahead = wrap(speck.depth - camera.depth, DUST_DEPTH) - 0.6
    const zoom = zoomAt(ahead)
    const x = camera.x + wrap(speck.x - camera.x, DUST_SPREAD) - DUST_SPREAD / 2
    const y = camera.y + wrap(speck.y - camera.y, DUST_SPREAD) - DUST_SPREAD / 2
    const at = project(x, y, zoom, camera, width, height)
    const point = { x: at.x + width / 2, y: at.y + height / 2 }
    const from = before[i] && Math.hypot(before[i].x - point.x, before[i].y - point.y) < width * 0.12 ? before[i] : point
    context.globalAlpha = 0.9 * ease((ahead + 0.6) / 0.5) * (1 - ease((ahead - 1.2) / 1.2))
    context.lineWidth = speck.size * zoom * (height / 700)
    context.beginPath()
    context.moveTo(from.x, from.y)
    context.lineTo(point.x + 0.01, point.y)
    context.stroke()
    return point
  })
}

function isResting(phrases: Phrase[], index: number, t: number): boolean {
  const end = phrases[index]?.end ?? -Infinity
  const next = phrases[index + 1]?.start ?? Infinity
  return next - end > TITLE_REST_SEC && t > end + 2 && t < next - 1.3
}

function Space({ phrases, playing }: { phrases: Phrase[]; playing: boolean }) {
  const reduce = useReducedMotion()
  const boxRef = useRef<HTMLDivElement>(null)
  const dustRef = useRef<HTMLCanvasElement>(null)
  const dust = useRef<Dust>({ points: [], color: "#fff", colorReadAt: -Infinity })
  const flight = useMemo(() => buildFlight(phrases), [phrases])
  const [index, setIndex] = useState(-1)
  const [resting, setResting] = useState(true)

  useLyricLoop(playing, (t) => {
    const now = phraseIndexAt(phrases, t)
    setIndex(now)
    setResting(isResting(phrases, now, t))
    const camera = cameraAt(flight, t)
    if (boxRef.current) drawPhrases(boxRef.current, flight, camera, t, reduce)
    if (dustRef.current) drawDust(dustRef.current, camera, dust.current)
    switchOn(boxRef.current?.querySelectorAll<HTMLElement>("[data-at]"), t)
  })

  return (
    <div aria-hidden className={styles.space}>
      {!reduce && <canvas ref={dustRef} className={styles.dust} />}
      <div ref={boxRef} data-rest={resting ? "" : undefined} className={styles.phrases}>
        {[index - 1, index, index + 1, index + 2].map(
          (i) => phrases[i] && <FloatingPhrase key={i} index={i} phrase={phrases[i]} />
        )}
      </div>
      <HideTitle when={!resting} />
    </div>
  )
}

/** Floating: the camera flies through the lyrics, and each phrase grows out of the dark and passes by */
export function FloatLayout({ track, lyrics, playing, idle }: ModeProps) {
  const { lines, note } = useSungLines(track, lyrics)
  const phrases = useMemo(() => buildPhrases(lines, track.durationSec, PHRASE_WIDTH), [lines, track.durationSec])
  return (
    <BlackStage track={track} note={note} idle={idle}>
      {phrases.length > 0 && <Space key={track.id} phrases={phrases} playing={playing} />}
    </BlackStage>
  )
}
