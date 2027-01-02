/** Shares of the radius */
const LABEL = 0.335
const LEAD_OUT = 0.375
const LEAD_IN = 0.955
/** Smooth gaps between the songs of a side */
const GAPS = [0.5, 0.615, 0.72, 0.845]

/** The first gradient on the graphics card holds up the screen for a tenth of a second, and these are drawn only once */
const ON_CPU: CanvasRenderingContext2DSettings = { willReadFrequently: true }

/** The same record every time */
function randomFrom(seed: number) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

function ring(ctx: CanvasRenderingContext2D, radius: number, width: number, style: string) {
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.lineWidth = width
  ctx.strokeStyle = style
  ctx.stroke()
}

/** How light the record is from the middle to the rim, four values per pixel */
function grooveLight(R: number): Float32Array {
  // Closer grooves than this shimmer in stripes when the picture is drawn a little smaller
  const spacing = Math.max(2.6, R / 150)
  const light = new Float32Array(Math.ceil(R * 4) + 8)
  const random = randomFrom(7)
  let level = 0.5
  let groove = -1
  let shine = 0
  for (let i = 0; i < light.length; i++) {
    const r = i / 4
    const share = r / R
    const body = share < 0.6 ? 16 - share * 6 : 12.4 + (share - 0.6) * 17
    const at = Math.floor(r / spacing)
    if (at !== groove) {
      groove = at
      // Loud and quiet parts of the music make wide rings that are a little lighter or darker
      level += (random() - 0.5) * 0.3 + (0.5 - level) * 0.07
      shine = 7 + Math.max(0, Math.min(1, level)) * 19 + random() * 8
      if (GAPS.some((gap) => Math.abs(share - gap) < 0.0065)) shine = 2
    }
    const grooved = share > LEAD_OUT && share < LEAD_IN
    light[i] = body + (grooved ? shine * (0.78 + 0.22 * Math.cos((r / spacing) * Math.PI * 2)) : 0)
  }
  return light
}

/** The black part. Made pixel by pixel, because hundreds of drawn rings would hold up the screen */
function makeBlank(px: number): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement("canvas"), { width: px, height: px })
  const ctx = canvas.getContext("2d", ON_CPU)
  if (!ctx) return canvas
  const R = px / 2
  const light = grooveLight(R)
  const image = ctx.createImageData(px, px)
  const pixels = new Uint32Array(image.data.buffer)
  const half = Math.ceil(R)
  // One quarter, mirrored to the other three
  for (let y = 0; y < half; y++) {
    for (let x = 0; x < half; x++) {
      const r = Math.hypot(R - x - 0.5, R - y - 0.5)
      if (r > R) continue
      const v = Math.round(light[Math.round(r * 4)])
      const alpha = Math.round(255 * Math.min(1, R - r))
      const color = (alpha << 24) | ((v + 1) << 16) | (v << 8) | v
      pixels[y * px + x] = color
      pixels[y * px + px - 1 - x] = color
      pixels[(px - 1 - y) * px + x] = color
      pixels[(px - 1 - y) * px + px - 1 - x] = color
    }
  }
  ctx.putImageData(image, 0, 0)
  ctx.translate(R, R)
  const unit = px / 700
  for (const at of GAPS) ring(ctx, (at + 0.0075) * R, 0.7 * unit, "rgb(255 255 255 / 0.13)")

  // A record is never quite flat. These faint wedges turn with it and make the turning visible
  const warp = ctx.createConicGradient(0.6, 0, 0)
  for (const [at, alpha] of [[0, 0], [0.09, 0.05], [0.2, 0], [0.47, 0], [0.56, 0.035], [0.66, 0], [0.8, 0.025], [1, 0]]) {
    warp.addColorStop(at, `rgb(255 255 255 / ${alpha})`)
  }
  ctx.beginPath()
  ctx.arc(0, 0, LEAD_IN * R, 0, Math.PI * 2)
  ctx.arc(0, 0, LEAD_OUT * R, 0, Math.PI * 2, true)
  ctx.fillStyle = warp
  ctx.fill()

  ring(ctx, 0.972 * R, 0.024 * R, "#161618")
  ring(ctx, 0.985 * R, 1.2 * unit, "rgb(255 255 255 / 0.2)")
  ring(ctx, 0.96 * R, unit, "rgb(0 0 0 / 0.7)")
  return canvas
}

/** Every song uses the same black part, so only the last size is kept */
let blank: HTMLCanvasElement | null = null

/** Draws a vinyl record with the cover on its label. After that it only turns, which costs almost nothing */
export function drawRecord(canvas: HTMLCanvasElement, px: number, cover: CanvasImageSource | null, color: string) {
  canvas.width = canvas.height = px
  const ctx = canvas.getContext("2d", ON_CPU)
  if (!ctx) return
  const R = px / 2
  const unit = px / 700
  if (blank?.width !== px) blank = makeBlank(px)
  ctx.drawImage(blank, 0, 0)
  ctx.translate(R, R)

  ctx.save()
  ctx.beginPath()
  ctx.arc(0, 0, LABEL * R, 0, Math.PI * 2)
  ctx.clip()
  ctx.fillStyle = color
  ctx.fillRect(-R, -R, px, px)
  ctx.imageSmoothingQuality = "high"
  if (cover) ctx.drawImage(cover, -LABEL * R, -LABEL * R, LABEL * px, LABEL * px)
  const paper = ctx.createRadialGradient(0, 0, LABEL * R * 0.2, 0, 0, LABEL * R)
  paper.addColorStop(0, "rgb(0 0 0 / 0)")
  paper.addColorStop(0.9, "rgb(0 0 0 / 0.08)")
  paper.addColorStop(1, "rgb(0 0 0 / 0.5)")
  ctx.fillStyle = paper
  ctx.fillRect(-R, -R, px, px)
  ctx.restore()
  ring(ctx, LABEL * R, 1.4 * unit, "rgb(0 0 0 / 0.85)")
  ring(ctx, (LABEL + 0.016) * R, unit, "rgb(255 255 255 / 0.1)")
  ring(ctx, LABEL * 0.46 * R, unit, "rgb(0 0 0 / 0.16)")

  ctx.beginPath()
  ctx.arc(0, 0, 0.021 * R, 0, Math.PI * 2)
  ctx.fillStyle = "#050505"
  ctx.fill()
  ring(ctx, 0.022 * R, 1.6 * unit, "rgb(255 255 255 / 0.35)")
}

/** Light from the room. It stays in place while the record turns under it */
export function drawSheen(canvas: HTMLCanvasElement, px: number, soft: string) {
  canvas.width = canvas.height = px
  const ctx = canvas.getContext("2d", ON_CPU)
  if (!ctx) return
  const R = px / 2
  ctx.translate(R, R)
  const streak = ctx.createConicGradient(-0.62, 0, 0)
  // Two bright wedges across from each other, each with a narrow core
  for (const start of [0, 0.5]) {
    const strength = start === 0 ? 1 : 0.75
    for (const [at, alpha] of [[0, 0], [0.035, 0.1], [0.062, 0.34], [0.07, 0.46], [0.078, 0.34], [0.11, 0.1], [0.17, 0]]) {
      streak.addColorStop(start + at, `color-mix(in srgb, ${soft} ${(alpha * strength * 100).toFixed(1)}%, transparent)`)
    }
  }
  ctx.fillStyle = streak
  ctx.beginPath()
  ctx.arc(0, 0, 0.955 * R, 0, Math.PI * 2)
  ctx.arc(0, 0, 0.35 * R, 0, Math.PI * 2, true)
  ctx.fill()
  // Fades toward the label, where the grooves are closer
  ctx.globalCompositeOperation = "destination-in"
  const reach = ctx.createRadialGradient(0, 0, 0.35 * R, 0, 0, R)
  reach.addColorStop(0, "rgb(0 0 0 / 0.35)")
  reach.addColorStop(0.55, "rgb(0 0 0 / 0.95)")
  reach.addColorStop(1, "rgb(0 0 0 / 0.7)")
  ctx.fillStyle = reach
  ctx.fillRect(-R, -R, px, px)
}
