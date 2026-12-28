"use client"

import { useEffect, useState } from "react"

import { type CoverMosaic, loadCoverMosaic } from "@/lib/recap/cover-mosaic"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import styles from "./recap.module.css"

/** Null while the covers are being put together */
export function useCoverMosaic(songs: Track[]): CoverMosaic | null {
  const [built, setBuilt] = useState<{ songs: Track[]; mosaic: CoverMosaic | null } | null>(null)
  useEffect(() => {
    let alive = true
    void loadCoverMosaic(songs).then((mosaic) => {
      if (alive) setBuilt({ songs, mosaic })
    })
    return () => {
      alive = false
    }
  }, [songs])
  return built?.songs === songs ? built.mosaic : null
}

/** CSS variables that .year and .tile use to find a song in the mosaic */
export function mosaicStyle(mosaic: CoverMosaic): React.CSSProperties {
  return { "--mosaic": `url("${mosaic.url}")`, "--side": mosaic.side } as React.CSSProperties
}

/** The year in big digits filled with covers. Gray until the covers are ready */
export function MosaicYear({
  year,
  mosaic,
  className,
}: {
  year: number
  mosaic: CoverMosaic | null
  className?: string
}) {
  const digits = String(year)
  return (
    <div
      className={cn(styles.year, className)}
      data-filled={mosaic ? "" : undefined}
      style={mosaic ? mosaicStyle(mosaic) : undefined}
      aria-hidden
    >
      <span>{digits.slice(0, 2)}</span>
      <span>{digits.slice(2)}</span>
    </div>
  )
}
