"use client"

import { type CSSProperties, type PointerEvent, useRef, useState, type WheelEvent } from "react"

import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"
import { usePlayer } from "../player-context"
import styles from "./glass.module.css"
import { GlassIcon } from "./icon"

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/** Upright volume control that fills from the bottom. Drag, scroll or use the arrow keys. The speaker mutes */
export function VolumePill({ className }: { className?: string }) {
  const { volume, setVolume, toggleMute } = usePlayer()
  const t = useT().player
  const [dragging, setDragging] = useState(false)
  /** Where a press on the speaker icon began. It mutes unless the pointer moves, which drags instead */
  const pressedAt = useRef<number | null>(null)
  const icon = volume === 0 ? "speaker-slash" : volume < 0.5 ? "speaker-low" : "speaker-high"

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    setVolume(clamp01((box.bottom - e.clientY) / box.height))
  }
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const box = e.currentTarget.getBoundingClientRect()
    if (box.bottom - e.clientY < box.width) {
      pressedAt.current = e.clientY
      return
    }
    setDragging(true)
    follow(e)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (pressedAt.current !== null && Math.abs(e.clientY - pressedAt.current) > 3) {
      pressedAt.current = null
      setDragging(true)
    }
    if (dragging) follow(e)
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
        aria-orientation="vertical"
        className={cn(styles.input, "pointer-events-none")}
      />
    </div>
  )
}
