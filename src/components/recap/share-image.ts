import { LOGO_BARS, LOGO_STROKE } from "@/components/logo"
import { colorsFromHue } from "@/lib/cover-colors"
import { type CoverMosaic, loadCorsImage } from "@/lib/recap/cover-mosaic"

export const SHARE_WIDTH = 1080
export const SHARE_HEIGHT = 1350

/** The design is 39.7 units wide. Every size below is in these units */
const U = SHARE_WIDTH / 39.7
const PAD = 3 * U
const RIGHT = SHARE_WIDTH - PAD
const GRAY = "#ababab"

export type ShareList = { heading: string; names: string[] }

export type ShareContent = {
  year: number
  songs: ShareList
  artists: ShareList
  covers: { url?: string; hue: number }[]
}

function newCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas")
  canvas.width = SHARE_WIDTH
  canvas.height = SHARE_HEIGHT
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas is not available")
  return [canvas, ctx]
}

/** Canvas letterSpacing is missing in older Safari, so letters are placed one by one. Returns the width */
function drawSpaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, draw = true) {
  let at = x
  for (const letter of text) {
    if (draw) ctx.fillText(letter, at, y)
    at += ctx.measureText(letter).width + spacing
  }
  return at - spacing - x
}

function ellipsize(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text
  const letters = [...text]
  while (letters.length > 1 && ctx.measureText(`${letters.join("").trimEnd()}…`).width > width) letters.pop()
  return `${letters.join("").trimEnd()}…`
}

function drawYear(ctx: CanvasRenderingContext2D, year: string, family: string, mosaic: CoverMosaic | null) {
  const [layer, digits] = newCanvas()
  const font = (size: number) => `900 ${size}px ${family}`
  const spacing = -0.055
  let size = 14.2 * U
  digits.font = font(size)
  const width = drawSpaced(digits, year, 0, 0, spacing * size, false)
  size *= Math.min(1, (RIGHT - PAD + 0.5 * U) / width)
  digits.font = font(size)
  digits.fillStyle = "#3d3d3d"
  drawSpaced(digits, year, PAD - 0.5 * U, 14.13 * U, spacing * size)

  if (mosaic) {
    const tile = 2 * U * mosaic.side
    digits.globalCompositeOperation = "source-in"
    // One fill, because every source-in draw erases what is outside of it
    const [covers, sheet] = newCanvas()
    for (let y = PAD; y < 16 * U; y += tile) {
      for (let x = PAD - 0.5 * U; x < SHARE_WIDTH; x += tile) sheet.drawImage(mosaic.canvas, x, y, tile, tile)
    }
    digits.drawImage(covers, 0, 0)
    // Lifts dark covers off the dark background
    digits.globalCompositeOperation = "source-atop"
    digits.fillStyle = "rgb(255 255 255 / 0.14)"
    digits.fillRect(0, 0, SHARE_WIDTH, SHARE_HEIGHT)
  }
  ctx.drawImage(layer, 0, 0)
}

function drawList(ctx: CanvasRenderingContext2D, list: ShareList, family: string, x: number, width: number) {
  if (list.names.length === 0) return
  ctx.fillStyle = GRAY
  ctx.font = `400 ${1.5 * U}px ${family}`
  ctx.fillText(ellipsize(ctx, list.heading, width), x, 19.77 * U)
  list.names.forEach((name, i) => {
    const y = (23.24 + i * 3.078) * U
    ctx.fillStyle = GRAY
    ctx.font = `500 ${1.9 * U}px ${family}`
    ctx.fillText(String(i + 1), x, y)
    ctx.fillStyle = "#fff"
    ctx.font = `700 ${1.9 * U}px ${family}`
    ctx.fillText(ellipsize(ctx, name, width - 1.9 * U), x + 1.9 * U, y)
  })
}

function drawLogo(ctx: CanvasRenderingContext2D, family: string, bottom: number) {
  ctx.font = `800 ${2 * U}px ${family}`
  const spacing = -0.03 * 2 * U
  const width = drawSpaced(ctx, "Sonnely", 0, 0, spacing, false)
  const middle = bottom - 1.35 * U
  ctx.fillStyle = "#fff"
  drawSpaced(ctx, "Sonnely", RIGHT - width, middle + 0.71 * U, spacing)

  const mark = 2.7 * U
  ctx.save()
  ctx.translate(RIGHT - width - 0.5 * U - mark, middle - mark / 2)
  ctx.scale(mark / 48, mark / 48)
  ctx.strokeStyle = "#fff"
  ctx.lineWidth = LOGO_STROKE
  ctx.lineCap = "round"
  ctx.stroke(new Path2D(LOGO_BARS))
  ctx.restore()
}

/** The picture on the last card, 1080×1350. The card shows this same canvas, so what you see is what is saved */
export async function renderShareImage(content: ShareContent, mosaic: CoverMosaic | null): Promise<HTMLCanvasElement> {
  const [canvas, ctx] = newCanvas()
  const family = getComputedStyle(document.body).fontFamily
  const { songs, artists } = content
  const text = [content.year, "Sonnely…", songs.heading, artists.heading, ...songs.names, ...artists.names].join(" ")
  const [images] = await Promise.all([
    Promise.all(content.covers.map(({ url }) => loadCorsImage(url))),
    // Pretendard comes in many small files. Loading by text fetches just the ones these letters need
    ...[400, 700, 900].map((weight) => document.fonts.load(`${weight} 40px ${family}`, text).catch(() => [])),
  ])

  ctx.fillStyle = "#0b0b0b"
  ctx.fillRect(0, 0, SHARE_WIDTH, SHARE_HEIGHT)
  drawYear(ctx, String(content.year), family, mosaic)

  const second = PAD + 19.6 * U
  drawList(ctx, songs, family, PAD, artists.names.length > 0 ? 18.4 * U : RIGHT - PAD)
  drawList(ctx, artists, family, second, RIGHT - second)

  const top = SHARE_HEIGHT - PAD - 7 * U
  content.covers.forEach(({ hue }, i) => {
    const x = PAD + i * 7.8 * U
    const image = images[i]
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, top, 7 * U, 7 * U, 0.5 * U)
    ctx.clip()
    if (image) {
      ctx.drawImage(image, x, top, 7 * U, 7 * U)
    } else {
      ctx.fillStyle = colorsFromHue(hue).base
      ctx.fillRect(x, top, 7 * U, 7 * U)
    }
    ctx.restore()
  })
  drawLogo(ctx, family, SHARE_HEIGHT - PAD)
  return canvas
}

export async function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"))
  if (!blob) throw new Error("The picture could not be made")
  return blob
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  // The browser reads the file after the click returns
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
