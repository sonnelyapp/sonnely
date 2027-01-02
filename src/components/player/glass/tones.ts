import type { CoverColors } from "@/lib/cover-colors"

export type Rgb = [number, number, number]
/** h in degrees, s and v from 0 to 1 */
export type Hsv = { h: number; s: number; v: number }

export type Tones = {
  /** Full color, bright enough to read on black */
  strong: string
  /** Nearly white with a hint of the color */
  soft: string
  glow: [Rgb, Rgb, Rgb]
}

let probe: CanvasRenderingContext2D | null = null

/** Any CSS color as 0-255 numbers */
export function toRgb(color: string): Rgb {
  if (typeof document === "undefined") return [200, 200, 200]
  probe ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", {
    willReadFrequently: true,
  })
  if (!probe) return [200, 200, 200]
  probe.fillStyle = "#c8c8c8"
  probe.fillStyle = color
  probe.fillRect(0, 0, 1, 1)
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))))
  }
  return [channel(5), channel(3), channel(1)]
}

/** Chroma and hue in OKLCH, which keeps blue and yellow equally bright at the same lightness */
function chromaHue(rgb: Rgb): { chroma: number; hue: number } {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { chroma: Math.hypot(x, y), hue: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360 }
}

/** Covers with almost no color get plain white and gray instead of a random tint */
const GRAY_CHROMA = 0.035

function vivid(color: string): { strong: string; soft: string } {
  const { chroma, hue } = chromaHue(toRgb(color))
  if (chroma < GRAY_CHROMA) return { strong: "oklch(0.74 0.004 110)", soft: "oklch(0.96 0.006 110)" }
  const h = hue.toFixed(1)
  return {
    strong: `oklch(0.64 ${Math.min(0.21, Math.max(0.15, chroma * 1.25)).toFixed(3)} ${h})`,
    soft: `oklch(0.87 ${Math.min(0.075, chroma * 0.55).toFixed(3)} ${h})`,
  }
}

export function coverTones(colors: CoverColors): Tones {
  const [first, second, third] = colors.palette.map(vivid)
  return { ...first, glow: [toRgb(first.strong), toRgb(second.strong), toRgb(third.strong)] }
}
