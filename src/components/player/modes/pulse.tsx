"use client"

import { useEffect, useRef } from "react"

import { CoverArt } from "@/components/cover-art"
import { Controls, TrackInfo } from "../now-playing-parts"
import { estimateTempo } from "@/lib/audio/tempo"
import { readPlaybackSpectrum } from "../playback-energy"
import { usePlayer } from "../player-provider"
import type { ModeProps } from "./types"

/** 안쪽 가장자리를 출렁이게 하는 물결들: [몇 번 굽이치나, 빠르기, 처음 위치] */
const WAVES: [number, number, number][] = [
  [2, 0.16, 0.3],
  [3, -0.22, 1.9],
  [4, 0.27, 4.1],
  [5, -0.11, 2.7],
  [7, 0.34, 0.9],
]
/** 물결을 다 더했을 때 가장 큰 값. 이걸로 나눠 ±1 안으로 맞춰요 */
const WAVE_MAX = WAVES.reduce((sum, [k]) => sum + 1 / k, 0)
/** 커버 반지름 대비 캔버스 반 폭. 흰 띠가 바깥으로 가장 많이 부풀어도 들어가요 */
const BOX = 1.42
/** 고리 안쪽 가장자리를 몇 점으로 그릴지 */
const STEPS = 180

/**
 * 음악 반응: 둥근 커버를 하얗게 빛나는 고리가 감싸요.
 * 고리 안쪽 가장자리가 연기처럼 출렁이고, 음악이 세지면 더 크게 일렁여요.
 */
export function PulseLayout({ track, playing, onNavigate }: ModeProps) {
  const { readPlaybackTime } = usePlayer()
  const stageRef = useRef<HTMLDivElement>(null)
  const readTimeRef = useRef(readPlaybackTime)
  const bpmRef = useRef<number | null>(null)
  useEffect(() => {
    readTimeRef.current = readPlaybackTime
  }, [readPlaybackTime])

  // 곡 빠르기는 미리듣기 파일로 한 번 재요 (재생 소리를 못 읽을 때 박자를 맞추려고)
  useEffect(() => {
    bpmRef.current = null
    const url = track.previewUrl
    if (!url) return
    let alive = true
    void estimateTempo(url).then((bpm) => {
      if (alive) bpmRef.current = bpm
    })
    return () => {
      alive = false
    }
  }, [track.previewUrl])
  const ringRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const stage = stageRef.current
    const ring = ringRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!stage || !ring || !canvas || !ctx) return

    // 캔버스는 고리 크기만큼만 써요. 화면 전체 캔버스는 매 프레임 그리기엔 너무 무거워요
    let inner = 0
    const fit = () => {
      // 흰 고리는 가장자리가 부드러워서 고해상도가 필요 없어요. 1배로 그려 픽셀 수를 줄여요
      const dpr = 1
      const width = stage.clientWidth
      const height = stage.clientHeight
      // 넓은 화면은 정보가 왼쪽 아래로 빠져서 원이 높이를 거의 다 써요
      const basis = window.matchMedia("(min-width: 768px)").matches
        ? Math.min(height, width * 0.62)
        : Math.min(width, height)
      inner = basis * 0.27
      const size = inner * 2 * BOX
      ring.style.width = `${size}px`
      canvas.width = Math.round(size * dpr)
      canvas.height = Math.round(size * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    fit()

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const spectrum = new Float32Array(16)
    let energy = 0.3
    let frame = 0
    // 물결 위치. 시간에 곱하지 않고 조금씩 더해 가야 세기가 바뀌어도 튀지 않아요
    let phase = 0
    let last = performance.now()

    const readEnergy = (now: number) => {
      if (!playing || still) return 0.2
      if (readPlaybackSpectrum(spectrum)) {
        // 저음 쪽을 더 쳐 줘요
        let sum = 0
        for (let i = 0; i < spectrum.length; i++) sum += spectrum[i]! * (i < 5 ? 1.6 : 0.7)
        return Math.min(1, (sum / spectrum.length) * 1.3)
      }
      const bpm = bpmRef.current
      if (bpm) {
        // 곡 빠르기에 맞춰 박자마다 부드럽게 부풀었다 가라앉아요
        const beat = (readTimeRef.current() * bpm) / 60
        const bump = (0.5 + 0.5 * Math.cos(2 * Math.PI * (beat % 1))) ** 3
        return 0.15 + 0.8 * bump
      }
      // 빠르기를 아직 모를 때: 천천히 숨 쉬듯
      return 0.4 + 0.25 * Math.sin(now / 1100)
    }

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const target = readEnergy(now)
      energy += (target - energy) * 0.18
      if (!still) phase += dt * (1.4 + energy * 1.6)

      const c = inner * BOX
      // 물결 위치는 시간에 따라 흐르고, 세기에 따라 크게 굽이쳐요
      const amp = inner * (0.07 + energy * 0.14)
      // 박자에 맞춰 흰 띠가 바깥으로 살짝 부풀어요
      const base = inner * (1.09 + energy * 0.05)

      const edge = new Path2D()
      for (let i = 0; i <= STEPS; i++) {
        const a = (i / STEPS) * Math.PI * 2
        let w = 0
        for (const [k, speed, offset] of WAVES) w += Math.sin(k * a + phase * speed * k + offset) / k
        // ±1로 맞춰서 흰 띠가 커버를 덮거나 캔버스 밖으로 나가지 않게 해요
        const r = base + (w / WAVE_MAX) * amp
        const x = c + Math.cos(a) * r
        const y = c + Math.sin(a) * r
        if (i === 0) edge.moveTo(x, y)
        else edge.lineTo(x, y)
      }
      edge.closePath()
      const body = new Path2D(edge)
      body.arc(c, c, inner, 0, Math.PI * 2)

      ctx.clearRect(0, 0, c * 2, c * 2)
      ctx.fillStyle = "rgb(250 250 252)"
      ctx.fill(body, "evenodd")
      // 바깥 가장자리를 몇 번 겹쳐 그어 부드럽게 번지게 해요 (흐림 효과보다 훨씬 가벼워요)
      ctx.strokeStyle = "rgb(255 255 255)"
      for (const [lw, alpha] of [
        [0.08, 0.16],
        [0.03, 0.4],
      ] as const) {
        ctx.globalAlpha = alpha
        ctx.lineWidth = inner * lw
        ctx.stroke(edge)
      }
      ctx.globalAlpha = 1
      // 흰 띠 안쪽 원을 한 번 더 그어 커버 가장자리와 이음새 없이 붙여요
      ctx.lineWidth = Math.max(2, inner * 0.012)
      ctx.beginPath()
      ctx.arc(c, c, inner, 0, Math.PI * 2)
      ctx.stroke()

      // 바깥 빛은 고정된 그림자라 투명도만 바꿔요 (다시 그리지 않아요)
      const glow = glowRef.current
      if (glow) glow.style.opacity = String(0.45 + energy * 0.55)
      // 박자에 맞춰 고리와 커버가 통째로 살짝 커졌다 작아져요 (GPU가 처리해서 가벼워요)
      ring.style.scale = String(0.97 + energy * 0.06)

      if (playing && !still) frame = requestAnimationFrame(draw)
    }

    if (playing && !still) frame = requestAnimationFrame(draw)
    else draw(performance.now())

    const resize = new ResizeObserver(() => {
      fit()
      if (!playing || still) draw(performance.now())
    })
    resize.observe(stage)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
    }
  }, [playing])

  return (
    <div className="relative flex min-h-0 flex-1 flex-col md:block">
      <div ref={stageRef} className="relative min-h-0 w-full flex-1 md:absolute md:inset-0">
        <div ref={ringRef} className="absolute top-1/2 left-1/2 aspect-square w-0 -translate-1/2 will-change-transform">
          <div
            ref={glowRef}
            className="absolute top-1/2 left-1/2 size-[80%] -translate-1/2 rounded-full shadow-[0_0_80px_22px_rgb(255_255_255/0.5)] will-change-[opacity]"
            aria-hidden
          />
          {/* 커버 가장자리가 흰 띠 안쪽 원과 딱 맞게, 흰 띠 아래로 살짝 더 들어가게 해요 (틈이 안 보이게) */}
          <CoverArt
            hue={track.coverHue}
            src={track.coverUrl}
            className="absolute top-1/2 left-1/2 size-[72.5%] -translate-1/2 rounded-full"
          />
          {/* 흰 띠는 커버 바깥에 그려요 */}
          <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 size-full" aria-hidden />
        </div>
      </div>
      {/* 넓은 화면은 제목·컨트롤을 왼쪽 아래에 작게 둬서 원이 가운데를 크게 차지해요 */}
      <div className="flex w-full shrink-0 flex-col gap-4 px-6 pb-8 md:absolute md:bottom-8 md:left-8 md:w-72 md:px-0 md:pb-0">
        <TrackInfo track={track} onNavigate={onNavigate} size="md" />
        <Controls compact />
      </div>
    </div>
  )
}
