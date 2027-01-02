"use client"

import { type CSSProperties, useState, type WheelEvent } from "react"

import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"
import { usePlayer } from "../player-context"
import styles from "./glass.module.css"
import { GlassIcon } from "./icon"

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/** Upright volume control that fills from the bottom. Drag, scroll or use the arrow keys */
export function VolumePill({ className }: { className?: string }) {
  const { volume, setVolume } = usePlayer()
  const t = useT().player
  const [dragging, setDragging] = useState(false)
  const icon = volume === 0 ? "speaker-slash" : volume < 0.5 ? "speaker-low" : "speaker-high"

  const follow = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    setVolume(clamp01((box.bottom - e.clientY) / box.height))
  }
  const onWheel = (e: WheelEvent) => setVolume(clamp01(volume - Math.sign(e.deltaY) * 0.04))

  return (
    <div
      className={cn(styles.volume, className)}
      style={{ "--level": volume } as CSSProperties}
      data-dragging={dragging ? "" : undefined}
      title={t.volume}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        setDragging(true)
        follow(e)
      }}
      onPointerMove={(e) => dragging && follow(e)}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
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
