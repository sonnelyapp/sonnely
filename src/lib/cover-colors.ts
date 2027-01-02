/**
 * 곡 커버에서 배경에 쓸 색을 뽑아요 (브라우저 전용).
 * 커버 이미지를 아주 작게 줄여 색을 세고, 선명한 색 위주로 대표색 3개를 골라요.
 * 이미지를 읽지 못하면(커버가 없거나 CORS 실패) 곡마다 정해진 coverHue로 대신 만들어요.
 */

export type CoverColors = {
  /** 배경을 물들이는 대표색 */
  base: string
  /** 움직이는 색 배경에 쓰는 색 3개 (대표색 순서) */
  palette: [string, string, string]
}

/** 커버 이미지가 없을 때: CoverArt 그라데이션과 같은 색으로 맞춰요 */
export function colorsFromHue(hue: number): CoverColors {
  return {
    base: `oklch(0.62 0.15 ${hue})`,
    palette: [
      `oklch(0.72 0.14 ${hue})`,
      `oklch(0.55 0.15 ${(hue + 25) % 360})`,
      `oklch(0.36 0.11 ${(hue + 50) % 360})`,
    ],
  }
}

const SAMPLE_PX = 32
const HUE_BUCKETS = 18

type Bucket = { weight: number; r: number; g: number; b: number }

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h: number
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return [h / 6, s, l]
}

/** 너무 어둡거나 밝은 색은 배경에 섞었을 때 티가 안 나서 중간 밝기로 당겨요 */
function toCss(r: number, g: number, b: number, minL = 0.38, maxL = 0.66): string {
  const [h, s, l] = rgbToHsl(r, g, b)
  const lightness = Math.min(Math.max(l, minL), maxL)
  return `hsl(${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(lightness * 100)}%)`
}

function colorsFromPixels(data: Uint8ClampedArray): CoverColors | null {
  const buckets: Bucket[] = Array.from({ length: HUE_BUCKETS }, () => ({ weight: 0, r: 0, g: 0, b: 0 }))
  let sumR = 0
  let sumG = 0
  let sumB = 0
  let count = 0

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    sumR += r
    sumG += g
    sumB += b
    count++

    const [h, s, l] = rgbToHsl(r, g, b)
    // 회색·검정·흰색은 거의 안 세고, 선명한 중간 밝기 색을 크게 쳐요
    if (s < 0.18 || l < 0.1 || l > 0.93) continue
    const weight = s * Math.max(0.05, 1 - Math.abs(l - 0.5) * 1.6)
    const bucket = buckets[Math.floor(h * HUE_BUCKETS) % HUE_BUCKETS]
    bucket.weight += weight
    bucket.r += r * weight
    bucket.g += g * weight
    bucket.b += b * weight
  }

  if (count === 0) return null

  const colorful = buckets
    .filter((bk) => bk.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .map((bk) => [bk.r / bk.weight, bk.g / bk.weight, bk.b / bk.weight] as const)
  const totalWeight = buckets.reduce((sum, bk) => sum + bk.weight, 0)

  // 흑백에 가까운 커버: 평균색을 그대로 써요
  if (colorful.length === 0 || totalWeight < count * 0.02) {
    const avg = toCss(sumR / count, sumG / count, sumB / count, 0.3, 0.6)
    return { base: avg, palette: [avg, toCss(sumR / count, sumG / count, sumB / count, 0.5, 0.75), avg] }
  }

  const [first, second = first, third = second] = colorful
  return {
    base: toCss(...first),
    palette: [toCss(...first), toCss(...second, 0.35, 0.7), toCss(...third, 0.28, 0.6)],
  }
}

/**
 * 같은 주소라도 CORS 없이 먼저 받아 둔 캐시가 있으면 캔버스가 막혀요.
 * 그래서 색 뽑기용 요청은 주소 끝에 표시를 붙여 따로 받아요.
 */
export function corsUrl(url: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}sonnelycolor=1`
}

async function readImage(url: string): Promise<CoverColors | null> {
  const img = new Image()
  img.crossOrigin = "anonymous"
  img.decoding = "async"
  img.src = corsUrl(url)
  try {
    await img.decode()
    const canvas = document.createElement("canvas")
    canvas.width = SAMPLE_PX
    canvas.height = SAMPLE_PX
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, SAMPLE_PX, SAMPLE_PX)
    return colorsFromPixels(ctx.getImageData(0, 0, SAMPLE_PX, SAMPLE_PX).data)
  } catch {
    return null
  }
}

const cache = new Map<string, Promise<CoverColors | null>>()

/** 커버 주소마다 한 번만 계산해요 */
export function loadCoverColors(url: string): Promise<CoverColors | null> {
  let pending = cache.get(url)
  if (!pending) {
    // A failed load (offline, temporary network error) is not remembered, so a later visit can try again
    pending = readImage(url).then((colors) => {
      if (!colors) cache.delete(url)
      return colors
    })
    cache.set(url, pending)
  }
  return pending
}
