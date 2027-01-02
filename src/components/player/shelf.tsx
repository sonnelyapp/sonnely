"use client"

import { memo, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"

import { CoverArt } from "@/components/cover-art"
import { artworkUrl } from "@/lib/apple/convert"
import { corsUrl } from "@/lib/cover-colors"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"
import { MotionArtwork } from "./motion-artwork"
import { usePlayer } from "./player-context"
import { coverStyle, VISIBLE } from "./shelf-layout"
import styles from "./shelf.module.css"

/** Draw a few covers past the visible ones so dragging does not pop them in */
const RENDER_AROUND = VISIBLE + 2
/** 손가락·마우스를 이만큼 움직여야 끌기로 봐요 (그보다 적으면 누르기) */
const DRAG_START_PX = 6
/** 휠·트랙패드를 이만큼 굴리면 한 칸 넘겨요 */
const WHEEL_STEP = 60
const WHEEL_COOLDOWN_MS = 320
/** 곡을 못 바꾸면 이만큼 뒤에 원래 자리로 돌아와요 */
const PENDING_TIMEOUT_MS = 5000
const REFLECT_PX = 200
const REFLECT_H = 60
const canvasFilter =
  typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype

type Pending = { index: number; from: number; id: string; occurrence: number }

/** Which copy of a song this index is, so duplicates stay distinct when the queue changes */
function occurrenceOf(items: Track[], index: number): number {
  const id = items[index]?.id
  let count = 0
  for (let i = 0; i < index; i++) if (items[i]?.id === id) count++
  return count
}

function indexOfOccurrence(items: Track[], id: string, occurrence: number): number {
  let count = 0
  for (let i = 0; i < items.length; i++) {
    if (items[i]?.id !== id) continue
    if (count === occurrence) return i
    count++
  }
  return -1
}

function paintReflection(canvas: HTMLCanvasElement, img: HTMLImageElement) {
  canvas.width = REFLECT_PX
  canvas.height = REFLECT_H
  const ctx = canvas.getContext("2d")
  if (!ctx) return
  const slice = Math.max(1, Math.round(img.naturalHeight * (REFLECT_H / REFLECT_PX)))
  ctx.clearRect(0, 0, REFLECT_PX, REFLECT_H)
  ctx.save()
  if (canvasFilter) ctx.filter = "blur(1.2px)"
  ctx.translate(0, REFLECT_H)
  ctx.scale(1, -1)
  ctx.drawImage(img, 0, img.naturalHeight - slice, img.naturalWidth, slice, 0, 0, REFLECT_PX, REFLECT_H)
  ctx.restore()
  ctx.filter = "none"
  ctx.globalCompositeOperation = "destination-in"
  const fade = ctx.createLinearGradient(0, 0, 0, REFLECT_H)
  fade.addColorStop(0, "rgb(0 0 0 / 0.5)")
  fade.addColorStop(1, "rgb(0 0 0 / 0)")
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, REFLECT_PX, REFLECT_H)
}

function CoverReflect({ src, show }: { src?: string; show: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!show || !src) return
    const canvas = ref.current
    if (!canvas) return
    let alive = true
    const img = new Image()
    img.crossOrigin = "anonymous"
    img.decoding = "async"
    img.src = corsUrl(src)
    img.decode().then(
      () => {
        if (alive && ref.current) paintReflection(ref.current, img)
      },
      () => undefined
    )
    return () => {
      alive = false
    }
  }, [src, show])

  if (!show) return null
  return <canvas ref={ref} className={styles.reflect} aria-hidden />
}

function SharpCover({ track, allow }: { track: Track; allow: boolean }) {
  const src = artworkUrl(track.artwork, 1000)
  const [shown, setShown] = useState<string | null>(null)

  useEffect(() => {
    if (!allow || !src || src === track.coverUrl) return
    let alive = true
    const img = new Image()
    img.decoding = "async"
    img.src = src
    img.decode().then(
      () => {
        if (!alive) return
        setShown(src)
      },
      () => undefined
    )
    return () => {
      alive = false
    }
  }, [allow, src, track.coverUrl])

  if (!shown) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Apple 이미지 서버에서 크기를 골라 바로 받아요
    <img key={shown} src={shown} alt="" draggable={false} className={styles.sharp} />
  )
}

/**
 * 진열대: 재생 목록 커버가 줄지어 서 있고, 가운데가 지금 곡이에요.
 * 옆으로 끌거나(휠·트랙패드도 돼요) 옆 커버를 누르면 그 곡으로 넘어가요.
 * 라디오를 듣는 중에는 다음 곡을 고를 수 없어서 지금 곡 하나만 보여 줘요.
 */
export function Shelf({ track, renderInfo }: { track: Track; renderInfo: (focused: Track) => ReactNode }) {
  const { queue, queueIndex, station, jumpTo } = usePlayer()
  const locked = station != null || queueIndex < 0 || queue.length <= 1
  const single = useMemo(() => [track], [track])
  const items = locked ? single : queue
  const base = locked ? 0 : queueIndex

  // 넘겼지만 MusicKit이 아직 곡을 안 바꾼 자리. 곡이 바뀌면(queueIndex가 달라지면) 저절로 무시돼요
  const [pending, setPending] = useState<Pending | null>(null)
  // Follow the chosen song if the queue changes before playback reaches it
  const pendingIndex =
    pending && pending.from === queueIndex && !locked ? indexOfOccurrence(items, pending.id, pending.occurrence) : -1
  const settled = pendingIndex >= 0 ? pendingIndex : base
  // 끄는 동안 가운데에 온 커버. 아래 제목을 그 곡으로 바꿔 보여 줘요
  const [browsing, setBrowsing] = useState<number | null>(null)

  const go = useCallback(
    (index: number) => {
      const to = clamp(index, 0, items.length - 1)
      if (locked || to === settled) return
      const chosen = { index: to, from: queueIndex, id: items[to]?.id ?? "", occurrence: occurrenceOf(items, to) }
      setPending(chosen)
      jumpTo(to)
      window.setTimeout(() => setPending((p) => (p === chosen ? null : p)), PENDING_TIMEOUT_MS)
    },
    [items, locked, settled, queueIndex, jumpTo]
  )

  const focused = items[browsing ?? settled] ?? track

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:gap-8">
      <ShelfStage
        items={items}
        settled={settled}
        playingIndex={locked ? 0 : queueIndex}
        locked={locked}
        onGo={go}
        onBrowse={setBrowsing}
      />
      {renderInfo(focused)}
    </div>
  )
}

/**
 * 커버들. 재생 시간이 흐를 때마다 다시 그리지 않게 memo로 떼어 냈어요.
 * 끄는 동안에는 React를 거치지 않고 커버 위치(transform)만 바로 바꿔요. 그래야 60프레임으로 따라와요.
 */
const ShelfStage = memo(function ShelfStage({
  items,
  settled,
  playingIndex,
  locked,
  onGo,
  onBrowse,
}: {
  items: Track[]
  settled: number
  playingIndex: number
  locked: boolean
  onGo: (index: number) => void
  onBrowse: (index: number | null) => void
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const coverRefs = useRef(new Map<number, HTMLButtonElement>())
  const gesture = useRef<{ id: number; x: number; step: number; dragging: boolean; offset: number } | null>(null)
  const frame = useRef(0)
  const browsed = useRef<number | null>(null)
  const suppressClick = useRef(false)
  const wheel = useRef({ acc: 0, until: 0 })
  const [dragging, setDragging] = useState(false)
  const t = useT().nowPlaying

  /** Places every cover. center is a fraction while dragging */
  const layout = useCallback((center: number) => {
    for (const [at, el] of coverRefs.current) {
      for (const [name, value] of Object.entries(coverStyle(at - center))) el.style.setProperty(name, value)
    }
  }, [])

  // 곡이 바뀌거나 그릴 커버가 바뀌면 제자리로 (끄는 중이 아니면 CSS 전환으로 부드럽게 움직여요)
  useLayoutEffect(() => {
    const g = gesture.current
    // Covers mounted while dragging have no position yet, so place them at the dragged position
    layout(g?.dragging ? settled - g.offset : settled)
  }, [layout, settled, items])

  const setCover = useCallback((at: number, el: HTMLButtonElement | null) => {
    if (el) coverRefs.current.set(at, el)
    else coverRefs.current.delete(at)
  }, [])

  function onPointerDown(e: React.PointerEvent) {
    if (locked || e.button !== 0) return
    const cover = coverRefs.current.get(settled)
    // 커버 한 장 너비의 0.42배를 끌면 한 칸 (옆 커버가 가운데로 오는 거리와 비슷해요)
    const step = (cover?.offsetWidth ?? 280) * 0.42
    gesture.current = { id: e.pointerId, x: e.clientX, step, dragging: false, offset: 0 }
  }

  function onPointerMove(e: React.PointerEvent) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    const dx = e.clientX - g.x
    if (!g.dragging) {
      if (Math.abs(dx) < DRAG_START_PX) return
      g.dragging = true
      stageRef.current?.setPointerCapture(e.pointerId)
      setDragging(true)
    }
    // 양 끝에서는 덜 따라오게 해서 끝이라는 걸 느끼게 해요
    const raw = dx / g.step
    const min = settled - (items.length - 1)
    const max = settled
    g.offset = raw > max ? max + (raw - max) * 0.25 : raw < min ? min + (raw - min) * 0.25 : raw
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      const g2 = gesture.current
      if (!g2) return
      const center = settled - g2.offset
      layout(center)
      const near = clamp(Math.round(center), 0, items.length - 1)
      if (browsed.current !== near) {
        browsed.current = near
        onBrowse(near)
      }
    })
  }

  /** Ends the gesture and puts the covers back. Returns how far they were dragged, or null if it was only a press */
  function endDrag(e: React.PointerEvent): number | null {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return null
    gesture.current = null
    if (!g.dragging) return null
    cancelAnimationFrame(frame.current)
    frame.current = 0
    browsed.current = null
    setDragging(false)
    onBrowse(null)
    // settled stays the same when no other song is chosen, so the effect above would not do this
    layout(settled)
    return g.offset
  }

  function onPointerUp(e: React.PointerEvent) {
    const offset = endDrag(e)
    if (offset === null) return
    suppressClick.current = true
    window.setTimeout(() => (suppressClick.current = false), 0)
    onGo(Math.round(settled - offset))
  }

  function onWheel(e: React.WheelEvent) {
    if (locked) return
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    const now = performance.now()
    if (now < wheel.current.until) return
    wheel.current.acc += delta
    if (Math.abs(wheel.current.acc) < WHEEL_STEP) return
    const dir = Math.sign(wheel.current.acc)
    wheel.current = { acc: 0, until: now + WHEEL_COOLDOWN_MS }
    onGo(settled + dir)
  }

  const from = Math.max(0, settled - RENDER_AROUND)
  const to = Math.min(items.length - 1, settled + RENDER_AROUND)
  const shown = items.slice(from, to + 1).map((item, k) => ({ item, at: from + k }))

  return (
    <div
      ref={stageRef}
      role="group"
      aria-roledescription={t.shelfRole}
      aria-label={locked ? t.nowSong : t.shelfBrowse}
      data-dragging={dragging ? "" : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      // The browser cancels when it takes over, for example to scroll. The song stays the same then
      onPointerCancel={endDrag}
      onWheel={onWheel}
      className={`${styles.stage}${locked ? "" : ` ${styles.grab}`}`}
    >
      <div className={styles.glow} aria-hidden />
      {shown.map(({ item, at }) => (
        <button
          key={`${item.id}-${at}`}
          ref={(el) => setCover(at, el)}
          type="button"
          tabIndex={locked ? -1 : 0}
          aria-label={at === settled ? t.nowSongTitle(item.title) : t.playSong(item.title)}
          aria-current={at === settled ? "true" : undefined}
          onClick={() => {
            if (!suppressClick.current) onGo(at)
          }}
          className={styles.cover}
        >
          <CoverArt hue={item.coverHue} src={item.coverUrl} className={styles.art}>
            {at === settled && <SharpCover track={item} allow={!dragging} />}
            {at === settled && at === playingIndex && !dragging && <MotionArtwork track={item} />}
            {/* 옆 커버는 어둡게. filter 대신 검은 막의 투명도만 바꿔서 가벼워요 */}
            <span aria-hidden className={styles.dim} />
          </CoverArt>
          <CoverReflect src={item.coverUrl} show={Math.abs(at - settled) <= 1} />
        </button>
      ))}
    </div>
  )
})

function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), Math.max(min, max))
}
