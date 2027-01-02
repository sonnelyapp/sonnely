"use client"

import { memo, useEffect, useRef } from "react"

import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { coverTones } from "../glass/tones"
import { HeroCover } from "../hero-cover"
import { Controls, QueueList, TrackInfo } from "../now-playing-parts"
import { useCoverColors } from "../use-cover-colors"
import { drawRecord, drawSheen } from "./record"
import type { ModeProps } from "./types"
import styles from "./vinyl.module.css"

const MAX_RECORD_PX = 1200
/** A cover that takes longer than this is added to the label later */
const COVER_WAIT_MS = 150

/** The record and the light on it, drawn again only for another song, color or size */
const Disc = memo(function Disc({ track, strong, soft }: { track: Track; strong: string; soft: string }) {
  const record = useRef<HTMLCanvasElement>(null)
  const sheen = useRef<HTMLCanvasElement>(null)
  const src = track.coverUrl

  useEffect(() => {
    let alive = true
    let cover: HTMLImageElement | null = null
    let drawnPx = 0
    const canvas = record.current
    const size = () => Math.min(MAX_RECORD_PX, Math.round((canvas?.clientWidth ?? 0) * (window.devicePixelRatio || 1)))
    const draw = () => {
      const px = size()
      if (!alive || !canvas || !sheen.current || px < 2) return
      drawnPx = px
      try {
        drawRecord(canvas, px, cover, strong)
        drawSheen(sheen.current, Math.round(px / 2), soft)
      } catch {
        // An old browser without these gradients shows a plain record
      }
    }
    let timer = window.setTimeout(draw, src ? COVER_WAIT_MS : 0)
    const drawSoon = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(draw, COVER_WAIT_MS)
    }
    if (src) {
      const img = new Image()
      img.src = src
      img.decode().then(
        () => {
          cover = img
          window.clearTimeout(timer)
          draw()
        },
        () => undefined
      )
    }
    const observer = new ResizeObserver(() => {
      if (drawnPx && size() !== drawnPx) drawSoon()
    })
    if (canvas) observer.observe(canvas)
    return () => {
      alive = false
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }, [src, strong, soft])

  return (
    <div className={styles.disc}>
      <canvas ref={record} className={styles.record} />
      <canvas ref={sheen} className={styles.sheen} />
    </div>
  )
})

/** Vinyl: the record slides out of its sleeve and turns beside it */
export function VinylLayout({ track, playing, onNavigate }: ModeProps) {
  const t = useT().nowPlaying
  const tones = coverTones(useCoverColors(track))
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-10 overflow-y-auto px-6 pt-8 pb-10 md:flex-row md:justify-center md:gap-[min(6vw,6rem)] md:overflow-hidden md:px-10 md:pt-0">
      <div className={styles.stage} data-playing={playing ? "" : undefined}>
        <div key={track.id} className={styles.slide}>
          <Disc track={track} strong={tones.strong} soft={tones.soft} />
        </div>
        <div className={styles.sleeve}>
          <HeroCover track={track} motion={false} className={styles.print} />
        </div>
      </div>
      <div className={cn(styles.side, "flex w-full max-w-sm flex-col gap-6 lg:max-w-md")}>
        <div className="text-center">
          <TrackInfo track={track} onNavigate={onNavigate} size="xl" />
        </div>
        <Controls />
        <div className="np-hide np-hide-mouse hidden md:block">
          <p className="mb-2 text-xs font-bold text-muted-foreground">{t.upNext}</p>
          <QueueList limit={3} />
        </div>
      </div>
    </div>
  )
}
