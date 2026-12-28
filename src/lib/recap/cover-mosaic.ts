import { artworkUrl } from "@/lib/apple/convert"
import { colorsFromHue } from "@/lib/cover-colors"
import type { Track } from "@/lib/types"

const MIN_SIDE = 10
const TILE_PX = 120
const IMAGE_TIMEOUT_MS = 10_000

/** All covers in one square picture. The song at rank i is in cell i, counted row by row */
export type CoverMosaic = { url: string; canvas: HTMLCanvasElement; side: number }

/** Tiles per side of the square picture */
export function mosaicSide(count: number): number {
  return Math.max(MIN_SIDE, Math.ceil(Math.sqrt(count)))
}

/** Song shown in a cell. Leftover cells repeat the songs, shifted per row so the same cover does not line up */
export function songInCell(cell: number, count: number, side: number): number {
  return cell < count ? cell : (cell + 3 * Math.floor(cell / side)) % count
}

/** An image that can be drawn on a canvas and still exported. Null when it could not be loaded */
export async function loadCorsImage(url: string | undefined): Promise<HTMLImageElement | null> {
  if (!url) return null
  const img = new Image()
  img.crossOrigin = "anonymous"
  img.decoding = "async"
  // Same marker as cover-colors.ts: a copy cached without CORS headers would block the canvas
  img.src = `${url}${url.includes("?") ? "&" : "?"}sonnelycolor=1`
  let timer = 0
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error("Cover timed out")), IMAGE_TIMEOUT_MS)
  })
  try {
    await Promise.race([img.decode(), timeout])
    return img
  } catch {
    return null
  } finally {
    window.clearTimeout(timer)
  }
}

async function buildMosaic(songs: Track[]): Promise<{ mosaic: CoverMosaic | null; complete: boolean }> {
  const urls = songs.map((track) => artworkUrl(track.artwork, TILE_PX) ?? track.coverUrl)
  const images = new Map(
    await Promise.all([...new Set(urls)].map(async (url) => [url, await loadCorsImage(url)] as const))
  )
  const complete = urls.every((url) => !url || images.get(url))

  const side = mosaicSide(songs.length)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = side * TILE_PX
  const ctx = canvas.getContext("2d")
  if (!ctx) return { mosaic: null, complete }
  for (let cell = 0; cell < side * side; cell++) {
    const song = songInCell(cell, songs.length, side)
    const x = (cell % side) * TILE_PX
    const y = Math.floor(cell / side) * TILE_PX
    const image = images.get(urls[song])
    if (image) {
      ctx.drawImage(image, x, y, TILE_PX, TILE_PX)
    } else {
      ctx.fillStyle = colorsFromHue(songs[song].coverHue).base
      ctx.fillRect(x, y, TILE_PX, TILE_PX)
    }
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92))
  return { mosaic: blob && { url: URL.createObjectURL(blob), canvas, side }, complete }
}

let latest: { key: string; mosaic: Promise<CoverMosaic | null> } | null = null

/** The banner, the cards and the saved picture share one mosaic, so it is only built once per list */
export function loadCoverMosaic(songs: Track[]): Promise<CoverMosaic | null> {
  const key = songs.map((track) => track.id).join()
  if (latest?.key === key) return latest.mosaic
  const entry = {
    key,
    mosaic: buildMosaic(songs).then(({ mosaic, complete }) => {
      // Covers were missing (offline, for example): try again on the next visit
      if (!complete && latest === entry) latest = null
      return mosaic
    }),
  }
  latest = entry
  return entry.mosaic
}
