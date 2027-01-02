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

/** The record and the light on it, drawn again only for another song, color or size */
const Disc = memo(function Disc({ track, strong, soft }: { track: Track; strong: string; soft: string }) {
  const record = useRef<HTMLCanvasElement>(null)
  const sheen = useRef<HTMLCanvasElement>(null)
  const src = track.coverUrl

  useEffect(() => {
    let alive = true
    let timer = 0
    let cover: HTMLImageElement | null = null
    const draw = () => {
      if (!alive || !record.current || !sheen.current) return
      const px = Math.min(MAX_RECORD_PX, Math.round(record.current.clientWidth * (window.devicePixelRatio || 1)))
      if (px < 2) return
      drawRecord(record.current, px, cover, strong)
      drawSheen(sheen.current, Math.round(px / 2), soft)
    }
    draw()
    if (src) {
      const img = new Image()
      img.src = src
      img.decode().then(
        () => {
          cover = img
          draw()
        },
        () => undefined
      )
    }
    const onResize = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(draw, 150)
    }
    window.addEventListener("resize", onResize)
    return () => {
      alive = false
      window.clearTimeout(timer)
      window.removeEventListener("resize", onResize)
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
