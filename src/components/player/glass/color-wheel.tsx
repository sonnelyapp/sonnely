"use client"

import type { CSSProperties, KeyboardEvent, PointerEvent } from "react"

import { useT } from "@/lib/i18n/locale"
import styles from "./panel.module.css"
import type { Hsv } from "./tones"

const round = (n: number) => Math.round(n * 1000) / 1000

/** Hue around the circle, saturation from the middle out. Drag, or use the arrow keys */
export function ColorWheel({ label, color, onChange }: { label: string; color: Hsv; onChange: (color: Hsv) => void }) {
  const t = useT().nowPlaying.glow
  const { h, s, v } = color

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - box.left) / (box.width / 2) - 1
    const y = (e.clientY - box.top) / (box.height / 2) - 1
    onChange({
      h: Math.round((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
      s: round(Math.min(1, Math.hypot(x, y))),
      v,
    })
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const turn = { ArrowLeft: -6, ArrowRight: 6 }[e.key]
    const grow = { ArrowDown: -0.05, ArrowUp: 0.05 }[e.key]
    if (turn === undefined && grow === undefined) return
    e.preventDefault()
    onChange({ h: (h + (turn ?? 0) + 360) % 360, s: round(Math.min(1, Math.max(0, s + (grow ?? 0)))), v })
  }

  const angle = (h * Math.PI) / 180
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={h}
      aria-valuetext={t.wheelValue(h, Math.round(s * 100))}
      className={styles.wheel}
      style={
        {
          "--x": `${50 + Math.cos(angle) * s * 50}%`,
          "--y": `${50 + Math.sin(angle) * s * 50}%`,
          "--dark": 1 - v,
        } as CSSProperties
      }
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        follow(e)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) follow(e)
      }}
      onKeyDown={onKeyDown}
    >
      <i aria-hidden />
    </div>
  )
}
