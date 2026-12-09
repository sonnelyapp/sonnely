"use client"

import { type ReactNode, useRef, useState } from "react"

import { CoverArt } from "@/components/cover-art"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { MotionArtwork } from "./motion-artwork"
import { usePlayer } from "./player-provider"

/** 가운데에서 몇 칸까지 그릴지. 더 먼 커버는 안 보여서 그리지 않아요 */
const VISIBLE = 5
/** 손가락·마우스를 이만큼 움직여야 끌기로 봐요 (그보다 적으면 누르기) */
const DRAG_START_PX = 6
/** 휠·트랙패드를 이만큼 굴리면 한 칸 넘겨요 */
const WHEEL_STEP = 60
const WHEEL_COOLDOWN_MS = 320

type Pending = { index: number; from: number }

/**
 * 진열대: 재생 목록 커버가 줄지어 서 있고, 가운데가 지금 곡이에요.
 * 옆으로 끌거나(휠·트랙패드도 돼요) 옆 커버를 누르면 그 곡으로 넘어가요.
 * 라디오를 듣는 중에는 다음 곡을 고를 수 없어서 지금 곡 하나만 보여 줘요.
 */
export function Shelf({ track, renderInfo }: { track: Track; renderInfo: (focused: Track) => ReactNode }) {
  const { queue, queueIndex, station, jumpTo } = usePlayer()
  const locked = station != null || queueIndex < 0 || queue.length <= 1
  const items = locked ? [track] : queue
  const base = locked ? 0 : queueIndex

  // 넘겼지만 MusicKit이 아직 곡을 안 바꾼 자리. 곡이 바뀌면(queueIndex가 달라지면) 저절로 무시돼요
  const [pending, setPending] = useState<Pending | null>(null)
  const settled = pending && pending.from === queueIndex && !locked ? pending.index : base

  // 끌고 있는 동안 몇 칸 움직였는지 (소수)
  const [drag, setDrag] = useState<number | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<{ id: number; x: number; step: number; dragging: boolean; offset: number } | null>(null)
  const suppressClick = useRef(false)
  const wheel = useRef({ acc: 0, until: 0 })

  const center = settled - (drag ?? 0)
  const focusIndex = clamp(Math.round(center), 0, items.length - 1)
  const focused = items[focusIndex] ?? track

  function go(index: number) {
    const to = clamp(index, 0, items.length - 1)
    if (locked || to === settled) return
    setPending({ index: to, from: queueIndex })
    jumpTo(to)
    // 곡을 못 바꾸면 원래 자리로 돌아오게 잠시 뒤 풀어요
    window.setTimeout(() => setPending((p) => (p?.index === to ? null : p)), 5000)
  }

  function onPointerDown(e: React.PointerEvent) {
    if (locked || e.button !== 0) return
    const cover = stageRef.current?.querySelector<HTMLElement>("[data-shelf-center]")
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
    }
    // 양 끝에서는 덜 따라오게 해서 끝이라는 걸 느끼게 해요
    const raw = dx / g.step
    const min = settled - (items.length - 1)
    const max = settled
    g.offset = raw > max ? max + (raw - max) * 0.25 : raw < min ? min + (raw - min) * 0.25 : raw
    setDrag(g.offset)
  }

  function onPointerEnd(e: React.PointerEvent) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    if (!g.dragging) return
    suppressClick.current = true
    window.setTimeout(() => (suppressClick.current = false), 0)
    // 화면이 아직 다시 그려지기 전일 수 있어서 state 대신 마지막으로 끈 거리를 써요
    const target = Math.round(settled - g.offset)
    setDrag(null)
    go(target)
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
    go(settled + dir)
  }

  const from = Math.max(0, Math.floor(center) - VISIBLE)
  const to = Math.min(items.length - 1, Math.ceil(center) + VISIBLE)
  const shown = items.slice(from, to + 1).map((item, k) => ({ item, at: from + k }))

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:gap-8">
      <div
        ref={stageRef}
        role="group"
        aria-roledescription="진열대"
        aria-label={locked ? "지금 곡" : "재생 목록 커버. 옆으로 넘기면 그 곡을 틀어요"}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onWheel={onWheel}
        className={cn(
          "relative w-full shrink-0 touch-pan-y overflow-x-clip select-none [perspective:1100px] [--sz:min(64vw,38vh,17rem)] md:[--sz:min(30vw,44vh,22rem)]",
          !locked && "cursor-grab active:cursor-grabbing"
        )}
        style={{ height: "calc(var(--sz) * 1.32)" }}
      >
        {shown.map(({ item, at }) => {
          const d = at - center
          const near = Math.min(Math.abs(d), 1)
          const far = Math.max(Math.abs(d) - 1, 0)
          const side = Math.sign(d)
          const isCenter = at === focusIndex
          // 바로 옆 커버까지는 크게 벌어지고, 그 뒤로는 촘촘하게 겹쳐 서요
          const x = side * (near * 0.66 + far * 0.2)
          const transform = [
            `translateX(calc(var(--sz) * ${x.toFixed(4)}))`,
            `translateZ(calc(var(--sz) * ${(-near * 0.42 - far * 0.04).toFixed(4)}))`,
            `rotateY(${(-side * near * 58).toFixed(2)}deg)`,
          ].join(" ")
          return (
            <button
              key={`${item.id}-${at}`}
              type="button"
              tabIndex={locked ? -1 : 0}
              aria-label={isCenter ? `${item.title}, 지금 보고 있는 곡` : `${item.title} 틀기`}
              aria-current={at === settled ? "true" : undefined}
              data-shelf-center={isCenter ? "" : undefined}
              onClick={() => {
                if (suppressClick.current) return
                go(at)
              }}
              className={cn(
                "absolute top-0 left-[calc(50%-var(--sz)/2)] size-[var(--sz)] rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-white/70",
                drag === null && "transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                "motion-reduce:transition-none"
              )}
              style={{
                transform,
                zIndex: 100 - Math.round(Math.abs(d) * 10),
                opacity: Math.abs(d) > VISIBLE - 1 ? 0 : 1,
                // 바닥에 비친 모습 (Chrome·Safari)
                WebkitBoxReflect: "below 3px linear-gradient(transparent 62%, rgb(0 0 0 / 0.32))",
              }}
            >
              <CoverArt
                hue={item.coverHue}
                src={item.coverUrl}
                className={cn(
                  "size-full rounded-lg shadow-[0_24px_60px_rgb(0_0_0/0.5)] transition-[filter] duration-500",
                  !isCenter && "brightness-[0.62]"
                )}
              >
                {isCenter && drag === null && (locked || at === queueIndex) && <MotionArtwork track={item} />}
              </CoverArt>
            </button>
          )
        })}
      </div>
      {renderInfo(focused)}
    </div>
  )
}

function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), Math.max(min, max))
}
