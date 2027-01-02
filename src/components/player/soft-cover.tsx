"use client"

import { useEffect, useRef } from "react"

import { corsUrl } from "@/lib/cover-colors"

/** A power of two, so WebGL can mirror it past its edges */
const COVER_PX = 64

/** Shrinks to a few pixels and grows back step by step. That is a wide blur in every browser */
function soften(draw: (ctx: CanvasRenderingContext2D, px: number) => void): HTMLCanvasElement {
  const sheet = (px: number) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: px, height: px })
    const ctx = canvas.getContext("2d")
    if (ctx) ctx.imageSmoothingQuality = "high"
    return { canvas, ctx }
  }
  let from = sheet(COVER_PX)
  if (from.ctx) draw(from.ctx, COVER_PX)
  for (const px of [24, 9, 20, 40, COVER_PX]) {
    const to = sheet(px)
    to.ctx?.drawImage(from.canvas, 0, 0, px, px)
    from = to
  }
  return from.canvas
}

export function paletteCover(palette: readonly string[]) {
  return soften((ctx, px) => {
    const fill = ctx.createLinearGradient(0, 0, px, px)
    palette.forEach((color, i) => fill.addColorStop(i / Math.max(1, palette.length - 1), color))
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, px, px)
  })
}

export async function photoCover(url: string): Promise<HTMLCanvasElement> {
  const img = new Image()
  img.crossOrigin = "anonymous"
  img.src = corsUrl(url)
  await img.decode()
  return soften((ctx, px) => ctx.drawImage(img, 0, 0, px, px))
}

/** A cover so blurred that only its colors are left. It is 64 pixels wide and stretched, so the blur costs nothing */
export function SoftCover({
  url,
  palette,
  className,
}: {
  url: string | undefined
  /** Drawn when there is no cover to read */
  palette: readonly string[]
  className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const colors = palette.join("|")
  useEffect(() => {
    let alive = true
    const ctx = ref.current?.getContext("2d")
    if (!ctx) return
    const fromPalette = () => paletteCover(colors.split("|"))
    void (url ? photoCover(url).catch(fromPalette) : Promise.resolve(fromPalette())).then((image) => {
      if (alive) ctx.drawImage(image, 0, 0)
    })
    return () => {
      alive = false
    }
  }, [url, colors])
  return <canvas ref={ref} width={COVER_PX} height={COVER_PX} aria-hidden className={className} />
}
