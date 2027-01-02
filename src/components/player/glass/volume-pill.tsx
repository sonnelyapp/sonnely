"use client"

import { type CSSProperties, type PointerEvent, useRef, useState, type WheelEvent } from "react"

import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"
import { usePlayer } from "../player-context"
import styles from "./glass.module.css"
import { GlassIcon } from "./icon"

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/**
 * Volume control that fills from the bottom, or from the left when horizontal.
 * Drag, scroll or use the arrow keys. The speaker mutes
 */
export function VolumePill({ horizontal = false, className }: { horizontal?: boolean; className?: string }) {
  const { volume, setVolume, toggleMute } = usePlayer()
  const t = useT().player
  const [dragging, setDragging] = useState(false)
  /** Where a press on the speaker icon began. It mutes unless the pointer moves, which drags instead */
  const pressedAt = useRef<number | null>(null)
  const icon = volume === 0 ? "speaker-slash" : volume < 0.5 ? "speaker-low" : "speaker-high"

  /** Pixels from the end with the speaker, and the length of the whole pill */
  const measure = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    return horizontal
      ? { at: e.clientX - box.left, length: box.width, speaker: box.height }
      : { at: box.bottom - e.clientY, length: box.height, speaker: box.width }
  }
  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const { at, length } = measure(e)
    setVolume(clamp01(at / length))
  }
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const { at, speaker } = measure(e)
    if (at < speaker) {
      pressedAt.current = at
      return
    }
    setDragging(true)
    follow(e)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (pressedAt.current !== null && Math.abs(measure(e).at - pressedAt.current) > 3) {
      pressedAt.current = null
      setDragging(true)
    }
    if (pressedAt.current === null && e.currentTarget.hasPointerCapture(e.pointerId)) follow(e)
  }
  const onPointerUp = () => {
    if (pressedAt.current !== null) toggleMute()
    pressedAt.current = null
    setDragging(false)
  }
  const onPointerCancel = () => {
    pressedAt.current = null
    setDragging(false)
  }
  const onWheel = (e: WheelEvent) => setVolume(clamp01(volume - Math.sign(e.deltaY) * 0.04))

  return (
    <div
      className={cn(styles.volume, className)}
      style={{ "--level": volume } as CSSProperties}
      data-horizontal={horizontal ? "" : undefined}
      data-dragging={dragging ? "" : undefined}
      title={t.volume}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onWheel={onWheel}
    >
      <span className={styles.speaker}>
        <GlassIcon name={icon} />
      </span>
      <span className={styles.filled} aria-hidden>
        <span className={styles.speaker}>
          <GlassIcon name={icon} />
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(volume * 100)}
        onChange={(e) => setVolume(Number(e.target.value) / 100)}
        aria-label={t.volume}
        aria-orientation={horizontal ? "horizontal" : "vertical"}
        className={cn(styles.input, "pointer-events-none")}
      />
    </div>
  )
}
