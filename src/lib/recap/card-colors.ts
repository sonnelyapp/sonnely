/** WCAG AA for normal text. Every text color on a card reaches this against its background */
export const MIN_CONTRAST = 4.5

/** Secondary text is the main text color with this much of the background mixed in */
const MUTED_MIX = 0.18

type Rgb = [number, number, number]
type Hsl = [number, number, number]

export type CardColors = { background: string; text: string; muted: string }

/**
 * deep: a dark shade under white text. vivid: a strong color under white text.
 * bright: a light shade under near-black text.
 */
export type CardTone = "deep" | "vivid" | "bright"

const DEEPEST = 0.21
const VIVID = 0.37
const BRIGHT = 0.49

function hslToRgb([h, s, l]: Hsl): Rgb {
  const channel = (n: number) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [channel(0), channel(8), channel(4)]
}

const toHex = (rgb: Rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`

const fromHex = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb

/** Reads the `hsl(210 40% 50%)` strings made by cover-colors.ts */
function parseHsl(color: string): Hsl {
  const [h, s, l] = color.match(/[\d.]+/g)?.map(Number) ?? []
  return color.startsWith("hsl(") && l !== undefined ? [h % 360, s / 100, l / 100] : [0, 0, 0.4]
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Contrast ratio of two #rrggbb colors (1 to 21) */
export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(fromHex(a)), luminance(fromHex(b))].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

/** Color for a cover that could not be read */
export const hueColor = (hue: number) => `hsl(${hue} 60% 45%)`

/** The most colorful of these colors */
export function mostVivid(colors: string[]): string {
  const chroma = (color: string) => {
    const [, s, l] = parseHsl(color)
    return s * (1 - Math.abs(2 * l - 1))
  }
  return colors.reduce((best, color) => (chroma(color) > chroma(best) ? color : best))
}

/** Card background from a cover color, moved darker or lighter until both text colors are readable on it */
export function cardColors(color: string, tone: CardTone): CardColors {
  const [h, s, l] = parseHsl(color)
  const bright = tone === "bright"
  const text: Rgb = bright ? hslToRgb([h, s, 0.04]) : [255, 255, 255]
  let lightness = bright ? Math.max(l, BRIGHT) : Math.min(l, tone === "deep" ? DEEPEST : VIVID)

  for (;;) {
    const background = hslToRgb([h, s, lightness])
    const muted = text.map((v, i) => Math.round(v + (background[i] - v) * MUTED_MIX)) as Rgb
    const found = { background: toHex(background), text: toHex(text), muted: toHex(muted) }
    if (contrast(found.background, found.muted) >= MIN_CONTRAST || lightness <= 0 || lightness >= 1) return found
    lightness = Math.min(Math.max(lightness + (bright ? 0.01 : -0.01), 0), 1)
  }
}
