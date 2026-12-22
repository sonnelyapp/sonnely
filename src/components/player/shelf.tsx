"use client"

import { memo, type ReactNode, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react"

import { CoverArt } from "@/components/cover-art"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { MotionArtwork } from "./motion-artwork"
import { usePlayer } from "./player-provider"

/** 가운데에서 이 칸 수까지 보여요. 더 먼 커버는 숨겨요 */
const VISIBLE = 4
/** 끌어서 넘어갈 수 있게 보이는 것보다 조금 더 그려 둬요 */
const RENDER_AROUND = VISIBLE + 4
/** 손가락·마우스를 이만큼 움직여야 끌기로 봐요 (그보다 적으면 누르기) */
const DRAG_START_PX = 6
/** 휠·트랙패드를 이만큼 굴리면 한 칸 넘겨요 */
const WHEEL_STEP = 60
const WHEEL_COOLDOWN_MS = 320
/** 곡을 못 바꾸면 이만큼 뒤에 원래 자리로 돌아와요 */
const PENDING_TIMEOUT_MS = 5000
const REFLECTION = "below 3px linear-gradient(transparent 62%, rgb(0 0 0 / 0.32))"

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
      setPending({ index: to, from: queueIndex, id: items[to]?.id ?? "", occurrence: occurrenceOf(items, to) })
      jumpTo(to)
      window.setTimeout(() => setPending((p) => (p?.index === to ? null : p)), PENDING_TIMEOUT_MS)
    },
    [items.length, locked, settled, queueIndex, jumpTo]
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

  /** 가운데가 center(소수)일 때 커버마다 자리를 잡아요 */
  const layout = useCallback((center: number) => {
    for (const [at, el] of coverRefs.current) {
      const d = at - center
      const dist = Math.abs(d)
      const near = Math.min(dist, 1)
      const far = Math.max(dist - 1, 0)
      const side = Math.sign(d)
      // 바로 옆 커버까지는 크게 벌어지고, 그 뒤로는 촘촘하게 겹쳐 서요
      const x = side * (near * 0.66 + far * 0.2)
      const z = -near * 0.42 - far * 0.04
      el.style.transform = `translateX(calc(var(--sz) * ${x.toFixed(4)})) translateZ(calc(var(--sz) * ${z.toFixed(4)})) rotateY(${(-side * near * 58).toFixed(2)}deg)`
      el.style.zIndex = String(100 - Math.round(dist * 10))
      el.style.opacity = dist > VISIBLE - 0.5 ? "0" : "1"
      el.style.visibility = dist > VISIBLE + 0.5 ? "hidden" : "visible"
      // 바닥 반사는 비싸서 가운데 근처 커버에만 줘요 (Chrome·Safari)
      el.style.setProperty("-webkit-box-reflect", dist < 2.5 ? REFLECTION : "none")
      el.style.setProperty("--dim", Math.min(near * 0.38 + far * 0.05, 0.6).toFixed(3))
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

  function onPointerEnd(e: React.PointerEvent) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    if (!g.dragging) return
    cancelAnimationFrame(frame.current)
    frame.current = 0
    browsed.current = null
    suppressClick.current = true
    window.setTimeout(() => (suppressClick.current = false), 0)
    setDragging(false)
    onBrowse(null)
    // 같은 자리로 돌아오면 settled가 안 바뀌어서 직접 제자리로 보내요
    layout(settled)
    onGo(Math.round(settled - g.offset))
  }

  function onPointerCancel(e: React.PointerEvent) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    if (!g.dragging) return
    cancelAnimationFrame(frame.current)
    frame.current = 0
    browsed.current = null
    setDragging(false)
    onBrowse(null)
    // A cancelled gesture (for example the browser taking over for scrolling) returns to the current song
    layout(settled)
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
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerCancel}
      onWheel={onWheel}
      className={cn(
        "group/shelf relative w-full shrink-0 touch-pan-y overflow-x-clip select-none [perspective:1100px]",
        "[--sz:min(64vw,38vh,17rem)] md:[--sz:min(30vw,44vh,22rem)]",
        !locked && "cursor-grab data-[dragging]:cursor-grabbing"
      )}
      style={{ height: "calc(var(--sz) * 1.32)" }}
    >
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
          className={cn(
            "absolute top-0 left-[calc(50%-var(--sz)/2)] size-[var(--sz)] rounded-lg outline-none will-change-transform focus-visible:ring-2 focus-visible:ring-white/70",
            "transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[dragging]/shelf:transition-none motion-reduce:transition-none"
          )}
        >
          <CoverArt
            hue={item.coverHue}
            src={item.coverUrl}
            className="size-full rounded-lg shadow-[0_18px_40px_rgb(0_0_0/0.45)]"
          >
            {at === settled && at === playingIndex && !dragging && <MotionArtwork track={item} />}
            {/* 옆 커버는 어둡게. filter 대신 검은 막의 투명도만 바꿔서 가벼워요 */}
            <span
              aria-hidden
              className="absolute inset-0 bg-black opacity-(--dim) transition-opacity duration-500 group-data-[dragging]/shelf:transition-none"
            />
          </CoverArt>
        </button>
      ))}
    </div>
  )
})

function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), Math.max(min, max))
}
