"use client"

import { useEffect, useRef, type CSSProperties } from "react"

import type { CoverColors } from "@/lib/cover-colors"
import { cn } from "@/lib/utils"
import { readPlaybackEnergy } from "./playback-energy"

/**
 * 커버를 여러 장 크게 흐려 겹쳐 천천히 어긋나게 밀어요.
 * 색이 서로 스며든 연기처럼 보이게 하고, 원형 색 점은 안 그려요.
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
  /** 예전 몰입 오버레이용. 지금은 안 쓰지만 호출부 호환용으로 남겨 둬요 */
  overlay?: boolean
  className?: string
}) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const root = rootRef.current
    if (!root) return

    let alive = true
    let frame = 0
    let smooth = 0.22

    const tick = (now: number) => {
      if (!alive) return
      const sampled = playing ? readPlaybackEnergy() : 0
      const breath = 0.4 + 0.28 * Math.sin(now / 280) + 0.16 * Math.sin(now / 450)
      const target = !playing ? 0.22 : sampled !== null && sampled > 0.02 ? Math.min(1, Math.max(sampled, 0.35)) : breath
      smooth += (target - smooth) * 0.2
      const e = smooth

      // 층마다 다른 주기·위상으로 밀어서 색이 서로 스며들게
      const aX = Math.sin(now / 2100) * 14 + Math.cos(now / 3400) * 8
      const aY = Math.sin(now / 1500) * 16 + Math.cos(now / 2300) * 11
      const aZ = 1.28 + e * 0.22 + Math.sin(now / 1100) * 0.1
      const aR = Math.sin(now / 2600) * 5.5 + Math.cos(now / 4100) * 2.8

      const bX = Math.cos(now / 1900) * 16 + Math.sin(now / 2900) * 9
      const bY = Math.cos(now / 1700) * 18 + Math.sin(now / 3200) * 10
      const bZ = 1.42 + e * 0.18 + Math.cos(now / 1300) * 0.12
      const bR = Math.cos(now / 3000) * -7 + Math.sin(now / 4700) * 3.2

      const cX = Math.sin(now / 2700 + 1.2) * 12 + Math.cos(now / 4200) * 7
      const cY = Math.cos(now / 2100 + 0.8) * 14 + Math.sin(now / 3600) * 9
      const cZ = 1.18 + e * 0.2 + Math.sin(now / 1600) * 0.09
      const cR = Math.sin(now / 3800) * 4.5

      root.style.setProperty("--np-a-x", `${aX}%`)
      root.style.setProperty("--np-a-y", `${aY}%`)
      root.style.setProperty("--np-a-z", String(aZ))
      root.style.setProperty("--np-a-r", `${aR}deg`)
      root.style.setProperty("--np-b-x", `${bX}%`)
      root.style.setProperty("--np-b-y", `${bY}%`)
      root.style.setProperty("--np-b-z", String(bZ))
      root.style.setProperty("--np-b-r", `${bR}deg`)
      root.style.setProperty("--np-c-x", `${cX}%`)
      root.style.setProperty("--np-c-y", `${cY}%`)
      root.style.setProperty("--np-c-z", String(cZ))
      root.style.setProperty("--np-c-r", `${cR}deg`)

      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [playing])

  const [p0, p1, p2] = colors.palette

  return (
    <div
      ref={rootRef}
      className={cn("np-motion-bg pointer-events-none absolute inset-0 overflow-hidden bg-[#050505]", className)}
      aria-hidden
      style={
        {
          "--np-a-x": "0%",
          "--np-a-y": "0%",
          "--np-a-z": "1.28",
          "--np-a-r": "0deg",
          "--np-b-x": "0%",
          "--np-b-y": "0%",
          "--np-b-z": "1.42",
          "--np-b-r": "0deg",
          "--np-c-x": "0%",
          "--np-c-y": "0%",
          "--np-c-z": "1.18",
          "--np-c-r": "0deg",
          "--np-mix-0": dusk(p0),
          "--np-mix-1": dusk(p1),
          "--np-mix-2": dusk(p2),
        } as CSSProperties
      }
    >
      {/* 커버 색을 넓게 깔아 서로 스며든 베이스 (원형 점 아님) */}
      <div className="np-motion-wash absolute inset-0" />

      {coverUrl && (
        <>
          <div className="np-motion-layer np-motion-a absolute inset-[-45%] will-change-transform">
            {/* eslint-disable-next-line @next/next/no-img-element -- 배경 안개용, next/image 불필요 */}
            <img
              src={coverUrl}
              alt=""
              draggable={false}
              className="size-full max-w-none object-cover brightness-[0.46] saturate-[1.15]"
              style={{ filter: "blur(96px)" }}
            />
          </div>
          <div className="np-motion-layer np-motion-b absolute inset-[-55%] will-change-transform opacity-[0.72]">
            {/* eslint-disable-next-line @next/next/no-img-element -- 배경 안개용, next/image 불필요 */}
            <img
              src={coverUrl}
              alt=""
              draggable={false}
              className="size-full max-w-none scale-x-[-1] object-cover object-[65%_40%] brightness-[0.4] saturate-[1.25]"
              style={{ filter: "blur(110px)" }}
            />
          </div>
          <div className="np-motion-layer np-motion-c absolute inset-[-40%] will-change-transform opacity-[0.55] mix-blend-soft-light">
            {/* eslint-disable-next-line @next/next/no-img-element -- 배경 안개용, next/image 불필요 */}
            <img
              src={coverUrl}
              alt=""
              draggable={false}
              className="size-full max-w-none object-cover object-[30%_70%] brightness-[0.5] saturate-[1.35]"
              style={{ filter: "blur(78px)" }}
            />
          </div>
        </>
      )}

      <div className="absolute inset-0 bg-black/38" />
    </div>
  )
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
