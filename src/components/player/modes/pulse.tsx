"use client"

import { useEffect, useRef } from "react"

import { Controls, TrackInfo } from "../now-playing-parts"
import { estimateTempo } from "@/lib/audio/tempo"
import { readPlaybackSpectrum } from "../playback-energy"
import { usePlayer } from "../player-provider"
import type { ModeProps } from "./types"

/** 고리를 굽이치게 하는 물결들: [몇 번 굽이치나, 빠르기, 처음 위치]. 2번 굽이(타원)는 빼서 원 모양을 지켜요 */
const WAVES: [number, number, number][] = [
  [3, -0.22, 1.9],
  [4, 0.27, 4.1],
  [5, -0.11, 2.7],
  [6, 0.19, 0.4],
  [7, 0.34, 0.9],
]
/** 물결을 다 더했을 때 가장 큰 값. 이걸로 나눠 ±1 안으로 맞춰요 */
const WAVE_MAX = WAVES.reduce((sum, [k]) => sum + 1 / k, 0)
/** 고리 기본 반지름 대비 캔버스 반 폭. 가장 크게 일렁여도 들어가요 */
const BOX = 1.5
/** 고리 안쪽 가장자리를 몇 점으로 그릴지 */
const STEPS = 180

/**
 * 음악 반응: 가운데가 빈 하얗게 빛나는 고리.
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
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const stage = stageRef.current
    const ring = ringRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!stage || !ring || !canvas || !ctx) return

    // 캔버스는 고리 크기만큼만 써요. 화면 전체 캔버스는 매 프레임 그리기엔 너무 무거워요
    let outer = 0
    const fit = () => {
      // 고화질 화면에서도 가장자리가 계단처럼 보이지 않게 화면 배율대로 그려요 (2배까지)
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const width = stage.clientWidth
      const height = stage.clientHeight
      // 넓은 화면은 정보가 왼쪽 아래로 빠져서 원이 높이를 거의 다 써요
      const basis = window.matchMedia("(min-width: 768px)").matches
        ? Math.min(height, width * 0.62)
        : Math.min(width, height)
      // outer = 고리 가운데 선의 기본 반지름. 캔버스는 고리가 가장 크게 일렁여도 들어가게 넉넉히
      outer = basis * 0.3
      ring.style.width = `${outer * 2 * BOX}px`
      canvas.width = Math.round(outer * 2 * BOX * dpr)
      canvas.height = Math.round(outer * 2 * BOX * dpr)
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
        const bump = (0.5 + 0.5 * Math.cos(2 * Math.PI * (beat % 1))) ** 4
        return 0.15 + 0.8 * bump
      }
      // 빠르기를 아직 모를 때: 천천히 숨 쉬듯
      return 0.4 + 0.25 * Math.sin(now / 1100)
    }

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const target = readEnergy(now)
      energy += (target - energy) * 0.3
      if (!still) phase += dt * (1.8 + energy * 2.2)

      const c = outer * BOX
      // 얇은 고리 전체가 물결치듯 굽이쳐요. 세기가 세면 더 크게
      const amp = outer * (0.04 + energy * 0.07)
      // 고리 두께도 박자에 맞춰 살짝 두꺼워져요
      const half = outer * (0.054 + energy * 0.027)

      const outerEdge = new Path2D()
      const innerEdge = new Path2D()
      for (let i = 0; i <= STEPS; i++) {
        const a = (i / STEPS) * Math.PI * 2
        let w = 0
        for (const [k, speed, offset] of WAVES) w += Math.sin(k * a + phase * speed * k + offset) / k
        const r = outer + (w / WAVE_MAX) * amp
        // 두께는 바깥·안쪽이 따로 조금씩 달라서 붓으로 그은 듯해요
        const t = half * (1 + 0.35 * Math.sin(3 * a - phase * 0.9))
        const cos = Math.cos(a)
        const sin = Math.sin(a)
        if (i === 0) {
          outerEdge.moveTo(c + cos * (r + t), c + sin * (r + t))
          innerEdge.moveTo(c + cos * (r - t), c + sin * (r - t))
        } else {
          outerEdge.lineTo(c + cos * (r + t), c + sin * (r + t))
          innerEdge.lineTo(c + cos * (r - t), c + sin * (r - t))
        }
      }
      outerEdge.closePath()
      innerEdge.closePath()
      const body = new Path2D(outerEdge)
      body.addPath(innerEdge)

      ctx.clearRect(0, 0, c * 2, c * 2)
      ctx.fillStyle = "rgb(250 250 252)"
      ctx.fill(body, "evenodd")

      // 박자에 맞춰 고리와 커버가 통째로 살짝 커졌다 작아져요 (GPU가 처리해서 가벼워요)
      ring.style.scale = String(0.9 + energy * 0.2)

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
          {/* 고리 안은 비워 둬서 뒤 배경이 비쳐요 */}
          <canvas
            ref={canvasRef}
            // 빛 번짐은 GPU 필터로 고리 모양 그대로 둘러요 (둥근 그림자 판을 따로 두면 원 경계가 비쳐 보여요)
            className="pointer-events-none absolute inset-0 size-full drop-shadow-[0_0_14px_rgb(255_255_255/0.7)]"
            aria-hidden
          />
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
