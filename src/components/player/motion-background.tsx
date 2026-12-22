"use client"

import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react"

import type { CoverColors } from "@/lib/cover-colors"
import { cn } from "@/lib/utils"

/** 흐린 층을 이만큼 작게 그려서 CSS로 키워요. 큰 블러라 해상도 차이는 안 보여요 */
const DOWNSCALE = 4

/**
 * 층마다 크기(inset)·블러·위치가 달라요. 움직임은 globals.css 의 np-motion-* 키프레임.
 * 클래스 문자열은 Tailwind가 찾을 수 있게 그대로 적어요.
 */
const LAYERS = [
  { key: "a", box: "inset-[-45%]", inset: 0.45, blur: 96, posX: 0.5, posY: 0.5, className: "" },
  { key: "b", box: "inset-[-55%] opacity-[0.72]", inset: 0.55, blur: 110, posX: 0.65, posY: 0.4, className: "scale-x-[-1]" },
  { key: "c", box: "inset-[-40%] opacity-[0.55] mix-blend-soft-light", inset: 0.4, blur: 78, posX: 0.3, posY: 0.7, className: "" },
] as const

type Layer = (typeof LAYERS)[number]

/**
 * 커버를 여러 장 크게 흐려 겹쳐 천천히 어긋나게 밀어요.
 * 색이 서로 스며든 연기처럼 보이게 하고, 원형 색 점은 안 그려요.
 *
 * 가볍게: 흐린 커버는 곡이 바뀔 때 한 번만 1/4 크기 캔버스에 그려 두고(매 프레임 블러 없음),
 * 움직임·숨쉬기는 전부 CSS 애니메이션(transform 계열)이라 메인 스레드가 안 깨어나요.
 * 일시정지거나 창이 안 보이면 애니메이션도 멈춰요.
 */
export function MotionBackground({
  colors,
  coverUrl,
  playing,
  className,
}: {
  colors: CoverColors
  coverUrl?: string | null
  playing: boolean
  trackKey: string
  className?: string
}) {
  const canvasRefs = useRef<(HTMLCanvasElement | null)[]>([])
  const visible = useSyncExternalStore(subscribeVisibility, isDocumentVisible, () => true)

  useEffect(() => {
    if (!coverUrl) return
    let cancelled = false
    let timer = 0
    // Do not keep the previous song's blurred cover while the new one is loading
    for (const canvas of canvasRefs.current) canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height)
    const img = new Image()
    img.decoding = "async"
    img.src = coverUrl

    const paint = () => {
      if (cancelled || !img.naturalWidth) return
      LAYERS.forEach((layer, i) => {
        const canvas = canvasRefs.current[i]
        if (canvas) paintLayer(canvas, img, layer)
      })
    }
    img.decode().then(paint, () => {
      // 새 커버를 못 읽으면 이전 곡 색이 남지 않게 비워요
      if (cancelled) return
      for (const canvas of canvasRefs.current) canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height)
    })

    // 창 비율이 바뀌면 커버 자르기(object-cover)를 다시 맞춰요
    const onResize = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(paint, 200)
    }
    window.addEventListener("resize", onResize)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      window.removeEventListener("resize", onResize)
    }
  }, [coverUrl])

  const [p0, p1, p2] = colors.palette

  return (
    <div
      className={cn("np-motion-bg pointer-events-none absolute inset-0 overflow-hidden bg-[#050505]", className)}
      data-paused={!playing || !visible ? "" : undefined}
      aria-hidden
      style={
        {
          "--np-mix-0": dusk(p0),
          "--np-mix-1": dusk(p1),
          "--np-mix-2": dusk(p2),
        } as CSSProperties
      }
    >
      {/* 커버 색을 넓게 깔아 서로 스며든 베이스 (원형 점 아님) */}
      <div className="np-motion-wash absolute inset-0" />

      {coverUrl && (
        // 재생 중 숨쉬듯 살짝 커졌다 작아져요 (예전 시간 기반 요동과 같은 주기)
        <div className="np-motion-breath np-motion-anim absolute inset-0">
          {LAYERS.map((layer, i) => (
            <div key={layer.key} className={cn("absolute", layer.box)}>
              <div className={`np-motion-${layer.key}1 np-motion-anim absolute inset-0`}>
                <div className={`np-motion-${layer.key}2 np-motion-anim absolute inset-0`}>
                  <canvas
                    ref={(el) => {
                      canvasRefs.current[i] = el
                    }}
                    className={cn("absolute inset-0 size-full", layer.className)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="absolute inset-0 bg-black/38" />
    </div>
  )
}

const canvasFilter =
  typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype

/** 층 상자의 1/4 크기로 커버를 object-cover 처럼 그리고 블러도 1/4 로 걸어요 */
function paintLayer(canvas: HTMLCanvasElement, img: HTMLImageElement, layer: Layer) {
  const boxW = canvas.clientWidth || window.innerWidth * (1 + layer.inset * 2)
  const boxH = canvas.clientHeight || window.innerHeight * (1 + layer.inset * 2)
  const w = Math.max(1, Math.round(boxW / DOWNSCALE))
  const h = Math.max(1, Math.round(boxH / DOWNSCALE))
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")
  if (!ctx) return

  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const dw = img.naturalWidth * s
  const dh = img.naturalHeight * s
  ctx.imageSmoothingQuality = "high"
  if (canvasFilter) {
    ctx.filter = `blur(${layer.blur / DOWNSCALE}px)`
    canvas.style.filter = ""
  } else {
    // 캔버스 filter 가 없는 WebView 는 예전처럼 CSS 블러 (상자 크기 기준 px)
    canvas.style.filter = `blur(${layer.blur}px)`
  }
  ctx.drawImage(img, (w - dw) * layer.posX, (h - dh) * layer.posY, dw, dh)
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange)
  return () => document.removeEventListener("visibilitychange", onChange)
}

function isDocumentVisible() {
  return document.visibilityState !== "hidden"
}

/** 커버 팔레트를 배경에 쓰기 좋게 어둡고 탁하게 */
function dusk(color: string): string {
  const raw = color.trim()
  const hsl = raw.match(/^hsla?\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/i)
  if (hsl) {
    const h = Number(hsl[1])
    const s = Math.min(58, Number(hsl[2]) * 0.8)
    const l = Math.min(30, Math.max(14, Number(hsl[3]) * 0.42))
    return `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`
  }
  const oklch = raw.match(/^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/i)
  if (oklch) {
    const l = Math.min(0.38, Math.max(0.2, Number(oklch[1]) * 0.52))
    const c = Math.min(0.11, Number(oklch[2]) * 0.8)
    return `oklch(${l} ${c} ${oklch[3]})`
  }
  return raw
}
