"use client"

import { useEffect, useRef, useState } from "react"

import { artworkUrl } from "@/lib/apple/convert"
import type { CoverColors } from "@/lib/cover-colors"
import type { Track } from "@/lib/types"
import { MotionArtwork } from "../motion-artwork"
import { Controls, TrackInfo } from "../now-playing-parts"
import styles from "./cover.module.css"
import type { ModeProps } from "./types"

/** Blurred copies are drawn this much smaller. The blur hides it */
const DOWNSCALE = 4
const FADE_MS = 1200

const canvasFilter =
  typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype

/**
 * Fills the window with the cover and mirrored copies around it, then blurs the result.
 * Mirrored edges meet without a seam, so the cover seems to go on past its own border.
 */
function paintTiles(canvas: HTMLCanvasElement, img: HTMLImageElement, blurShare: number) {
  const width = window.innerWidth / DOWNSCALE
  const height = window.innerHeight / DOWNSCALE
  // Keep in step with --tile and --top in cover.module.css
  const tile = Math.min(height * 0.96, width * 1.12)
  const top = Math.max(0, height * 0.4 - tile / 2)
  const blur = tile * blurShare
  const margin = Math.ceil(blur * 3)

  const sheet = document.createElement("canvas")
  sheet.width = Math.ceil(width + margin * 2)
  sheet.height = Math.ceil(height + margin * 2)
  const ink = sheet.getContext("2d")
  const ctx = canvas.getContext("2d")
  if (!ink || !ctx) return
  ink.imageSmoothingQuality = "high"
  const left = margin + (width - tile) / 2
  const columns = Math.ceil((left + tile) / tile)
  const rows = Math.ceil((sheet.height + tile) / tile)
  for (let col = -columns; col <= columns; col++) {
    for (let row = -rows; row <= rows; row++) {
      const flipX = col % 2 ? -1 : 1
      const flipY = row % 2 ? -1 : 1
      ink.setTransform(flipX, 0, 0, flipY, left + (col + 0.5) * tile, margin + top + (row + 0.5) * tile)
      ink.drawImage(img, -tile / 2, -tile / 2, tile + 0.5, tile + 0.5)
    }
  }

  canvas.width = Math.ceil(width)
  canvas.height = Math.ceil(height)
  if (canvasFilter) ctx.filter = `blur(${blur}px)`
  // WebViews without a canvas filter blur the finished canvas instead
  else canvas.style.filter = `blur(${blur * DOWNSCALE}px)`
  ctx.drawImage(sheet, -margin, -margin)
}

function CoverLayer({ track, src }: { track: Track; src: string }) {
  const [ready, setReady] = useState(false)
  const far = useRef<HTMLCanvasElement>(null)
  const near = useRef<HTMLCanvasElement>(null)
  const sharp = useRef<HTMLImageElement>(null)
  const small = track.coverUrl

  useEffect(() => {
    let alive = true
    let timer = 0
    let shown: HTMLImageElement | null = null
    const paint = () => {
      if (!alive || !shown) return
      if (far.current) paintTiles(far.current, shown, 0.05)
      if (near.current) paintTiles(near.current, shown, 0.016)
    }
    const load = async (url: string) => {
      const img = new Image()
      img.src = url
      await img.decode()
      // The small cover can arrive last when the large one is cached
      if (!alive || !sharp.current || (shown && shown.naturalWidth > img.naturalWidth)) return
      shown = img
      sharp.current.src = url
      paint()
      setReady(true)
    }
    // The small cover is usually on the device already, so the screen is not black while the large one loads
    if (small) load(small).catch(() => undefined)
    load(src).catch(() => undefined)

    const onResize = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(paint, 120)
    }
    window.addEventListener("resize", onResize)
    return () => {
      alive = false
      window.clearTimeout(timer)
      window.removeEventListener("resize", onResize)
    }
  }, [src, small])

  return (
    <div className={styles.layer} data-ready={ready ? "" : undefined}>
      <div className={styles.drift}>
        <canvas ref={far} className={styles.blurred} />
        <canvas ref={near} className={`${styles.blurred} ${styles.near}`} />
        <div className={styles.sharp}>
          {/* eslint-disable-next-line @next/next/no-img-element -- straight from Apple's image server in the size we ask for */}
          <img ref={sharp} alt="" draggable={false} />
          <MotionArtwork track={track} />
        </div>
      </div>
    </div>
  )
}

/** The cover melts into the whole window. The old cover stays under the new one until that has faded in */
export function CoverField({ track, colors, playing }: { track: Track; colors: CoverColors; playing: boolean }) {
  const src = artworkUrl(track.artwork, 1400) ?? track.coverUrl ?? null
  const [layers, setLayers] = useState<{ src: string; track: Track }[]>([])
  const top = layers[layers.length - 1]
  if (src && top?.src !== src) setLayers([...layers.slice(-1), { src, track }])

  useEffect(() => {
    if (layers.length < 2) return
    const timer = window.setTimeout(() => setLayers((now) => now.slice(-1)), FADE_MS + 800)
    return () => window.clearTimeout(timer)
  }, [layers])

  return (
    <div
      className={styles.field}
      data-paused={playing ? undefined : ""}
      style={{ backgroundColor: `color-mix(in oklab, ${colors.base} 55%, black)` }}
      aria-hidden
    >
      {layers.map((layer) => (
        <CoverLayer key={layer.src} track={layer.track} src={layer.src} />
      ))}
      <div className={styles.shade} />
    </div>
  )
}

export function CoverLayout({ track, onNavigate }: ModeProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-end gap-4 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center md:pb-9">
      <div className="max-w-xl [text-shadow:0_1px_18px_rgb(0_0_0/0.35)]">
        <TrackInfo track={track} onNavigate={onNavigate} size="md" />
      </div>
      <Controls />
    </div>
  )
}
