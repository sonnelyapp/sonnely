"use client"

import { useEffect, useRef } from "react"

import { CoverArt } from "@/components/cover-art"
import { Controls, TrackInfo } from "../now-playing-parts"
import { readPlaybackSpectrum } from "../playback-energy"
import { useCoverColors } from "../use-cover-colors"
import type { ModeProps } from "./types"

const BARS = 64

/** 음악 반응: 가운데 둥근 커버 둘레로 막대가 소리 세기에 맞춰 뻗고, 뒤에서 빛이 숨 쉬어요 */
export function PulseLayout({ track, playing, onNavigate }: ModeProps) {
  const colors = useCoverColors(track)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const coverRef = useRef<HTMLDivElement>(null)
  const paletteRef = useRef(colors.palette)
  useEffect(() => {
    paletteRef.current = colors.palette
  }, [colors.palette])

  useEffect(() => {
    const stage = stageRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!stage || !canvas || !ctx) return

    let width = 0
    let height = 0
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = stage.clientWidth
      height = stage.clientHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      // 커버는 막대 고리 안쪽에 딱 맞춰요
      const cover = coverRef.current
      if (cover) cover.style.width = `${Math.min(width, height) * 0.48}px`
    }
    fit()
    const resize = new ResizeObserver(fit)
    resize.observe(stage)

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const spectrum = new Float32Array(BARS / 2)
    const levels = new Float32Array(BARS)
    let glow = 0.3
    let frame = 0

    const draw = (now: number) => {
      const live = playing && !still && readPlaybackSpectrum(spectrum)
      let sum = 0
      for (let i = 0; i < BARS; i++) {
        // 왼쪽 반과 오른쪽 반이 거울처럼 같아요 (위가 저음)
        const k = i < BARS / 2 ? i : BARS - 1 - i
        let target: number
        if (!playing || still) target = 0.12 + 0.05 * Math.sin(k * 0.9)
        else if (live) target = spectrum[k]!
        else {
          // 소리를 못 읽을 때: 저음 쪽이 크게 출렁이는 가짜 박동
          const beat = Math.max(0, Math.sin(now / 260)) ** 3
          const wave = 0.5 + 0.5 * Math.sin(now / (380 + k * 23) + k * 1.7)
          target = (0.18 + 0.5 * wave * (1 - k / (BARS / 2)) * 0.8 + 0.35 * beat * (1 - k / BARS)) * 0.9
        }
        // 올라갈 땐 빠르게, 내려갈 땐 천천히
        const cur = levels[i]!
        levels[i] = cur + (target - cur) * (target > cur ? 0.45 : 0.12)
        sum += levels[i]!
      }
      const energy = sum / BARS
      glow += (energy - glow) * 0.08

      const [c1, c2, c3] = paletteRef.current
      const cx = width / 2
      const cy = height / 2
      const radius = Math.min(width, height) * 0.24
      const reach = Math.min(width, height) * 0.2

      ctx.clearRect(0, 0, width, height)
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.6, cx, cy, radius + reach * 1.6)
      halo.addColorStop(0, c1)
      halo.addColorStop(1, "transparent")
      ctx.globalAlpha = 0.25 + glow * 0.5
      ctx.fillStyle = halo
      ctx.fillRect(0, 0, width, height)
      ctx.globalAlpha = 1

      const barWidth = Math.max(2, ((Math.PI * 2 * radius) / BARS) * 0.55)
      ctx.lineCap = "round"
      ctx.lineWidth = barWidth
      for (let i = 0; i < BARS; i++) {
        const angle = (i / BARS) * Math.PI * 2 - Math.PI / 2
        const len = 4 + levels[i]! * reach
        const r0 = radius + 10
        const grad = ctx.createLinearGradient(
          cx + Math.cos(angle) * r0,
          cy + Math.sin(angle) * r0,
          cx + Math.cos(angle) * (r0 + reach),
          cy + Math.sin(angle) * (r0 + reach)
        )
        grad.addColorStop(0, c2)
        grad.addColorStop(1, c3)
        ctx.strokeStyle = grad
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0)
        ctx.lineTo(cx + Math.cos(angle) * (r0 + len), cy + Math.sin(angle) * (r0 + len))
        ctx.stroke()
      }

      const cover = coverRef.current
      if (cover) cover.style.scale = String(1 + energy * 0.06)

      if (playing && !still) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    // 멈추면 한 번 그린 뒤 쉬어요. 크기가 바뀌면 다시 그려요
    const redraw = new ResizeObserver(() => {
      if (!playing || still) frame = requestAnimationFrame(draw)
    })
    redraw.observe(stage)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      redraw.disconnect()
    }
  }, [playing])

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-4 px-6 pb-8">
      <div ref={stageRef} className="relative min-h-0 w-full flex-1">
        <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden />
        <div
          ref={coverRef}
          className="absolute top-1/2 left-1/2 aspect-square w-0 -translate-1/2 will-change-transform"
        >
          <CoverArt
            hue={track.coverHue}
            src={track.coverUrl}
            className="size-full rounded-full shadow-[0_20px_60px_rgb(0_0_0/0.5)]"
          />
        </div>
      </div>
      <div className="flex w-full max-w-sm shrink-0 flex-col gap-5">
        <TrackInfo track={track} onNavigate={onNavigate} />
        <Controls />
      </div>
    </div>
  )
}
