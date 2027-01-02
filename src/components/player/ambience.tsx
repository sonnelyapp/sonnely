"use client"

import { useEffect, useRef, useState } from "react"

import type { CoverColors } from "@/lib/cover-colors"
import { SMOKE_FRAGMENT, SMOKE_VERTEX, SNOW_FRAGMENT, SNOW_VERTEX } from "./ambience-shaders"
import { onAmbientFrame } from "./ambient-frame"
import { createProgram, uniformsOf } from "./gl"
import { coverTones, toRgb } from "./glass/tones"
import { paletteCover, photoCover } from "./soft-cover"
import { useReducedMotion } from "./use-reduced-motion"

/** Drawn no larger than this and stretched: smoke has no sharp edges */
const MAX_PIXELS = 1_500_000
const SONG_FADE_SEC = 1.4
const MAX_FLAKES = 190
const AREA_PER_FLAKE = 7800

type Scene = {
  setCover: (image: HTMLCanvasElement) => void
  setRunning: (on: boolean) => void
  setTint: (rgb: [number, number, number]) => void
  destroy: () => void
}

function createScene(canvas: HTMLCanvasElement, smoke: boolean, snow: boolean, still: boolean): Scene | null {
  const gl = canvas.getContext("webgl", {
    alpha: !smoke,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  })
  const smokeProgram = gl && smoke ? createProgram(gl, SMOKE_VERTEX, SMOKE_FRAGMENT, ["at"]) : null
  const snowProgram = gl && snow ? createProgram(gl, SNOW_VERTEX, SNOW_FRAGMENT, ["seed", "more"]) : null
  if (!gl || (smoke && !smokeProgram) || (snow && !snowProgram)) return null

  const smokeAt = smokeProgram && uniformsOf(gl, smokeProgram, ["size", "time", "blend", "before", "cover"])
  const snowAt = snowProgram && uniformsOf(gl, snowProgram, ["size", "time", "unit", "tint", "shown"])

  const screen = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, screen)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const flakes = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, flakes)
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: MAX_FLAKES * 6 }, Math.random), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)

  const textures = [0, 1].map((slot) => {
    const texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + slot)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    return texture
  })
  const covers: HTMLCanvasElement[] = []

  let time = 40 + Math.random() * 200
  let speed = 0
  let running = false
  let fade = 1
  let shown = 0
  let unit = 1
  let count = 0
  let tint = [1, 1, 1]
  let stale = true

  const upload = (slot: number, image: HTMLCanvasElement) => {
    gl.activeTexture(gl.TEXTURE0 + slot)
    gl.bindTexture(gl.TEXTURE_2D, textures[slot])
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
  }

  function resize() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height || !gl) return
    unit = Math.min(1, Math.sqrt(MAX_PIXELS / (width * height)))
    canvas.width = Math.round(width * unit)
    canvas.height = Math.round(height * unit)
    gl.viewport(0, 0, canvas.width, canvas.height)
    count = Math.min(MAX_FLAKES, Math.max(36, Math.round((width * height) / AREA_PER_FLAKE)))
    stale = true
  }

  function paint(passedMs: number) {
    if (!gl || !canvas.width) return
    const passed = passedMs / 1000
    // Glides to a stop, so a paused song lets the snow hang in the air
    speed += ((running && !still ? 1 : 0) - speed) * Math.min(1, passed * 2.4)
    if (speed < 0.004 && fade === 1 && shown === 1 && !stale) return
    stale = false
    time += passed * speed
    fade = still ? 1 : Math.min(1, fade + passed / SONG_FADE_SEC)
    shown = Math.min(1, shown + passed / 1.2)

    if (smokeProgram && smokeAt && covers.length > 0) {
      gl.disable(gl.BLEND)
      gl.useProgram(smokeProgram)
      gl.disableVertexAttribArray(1)
      gl.bindBuffer(gl.ARRAY_BUFFER, screen)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      gl.uniform2f(smokeAt.size, canvas.width, canvas.height)
      gl.uniform1f(smokeAt.time, time)
      gl.uniform1f(smokeAt.blend, fade * fade * (3 - 2 * fade))
      gl.uniform1i(smokeAt.before, 0)
      gl.uniform1i(smokeAt.cover, 1)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    } else {
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    if (snowProgram && snowAt) {
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.useProgram(snowProgram)
      gl.enableVertexAttribArray(1)
      gl.bindBuffer(gl.ARRAY_BUFFER, flakes)
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0)
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16)
      gl.uniform2f(snowAt.size, canvas.width / unit, canvas.height / unit)
      gl.uniform1f(snowAt.time, time)
      gl.uniform1f(snowAt.unit, unit)
      gl.uniform3f(snowAt.tint, tint[0], tint[1], tint[2])
      gl.uniform1f(snowAt.shown, shown)
      gl.drawArrays(gl.POINTS, 0, count)
    }
  }

  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  const stop = onAmbientFrame(paint)

  return {
    setCover(image) {
      upload(0, covers.at(-1) ?? image)
      upload(1, image)
      fade = covers.length > 0 ? 0 : 1
      covers.splice(0, covers.length, image)
      stale = true
    },
    setRunning(on) {
      running = on
    },
    setTint(rgb) {
      tint = rgb.map((v) => 0.55 + (0.45 * v) / 255)
      stale = true
    },
    destroy() {
      stop()
      observer.disconnect()
      // A browser only allows a few of these at a time. React may still be using the canvas in development
      if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext()
    },
  }
}

/**
 * Behind the now playing screen: slow smoke in the colors of the cover, with snow falling through it in winter.
 * One canvas and 30 pictures a second, whatever the size of the window.
 */
export function Ambience({
  colors,
  coverUrl,
  playing,
  smoke,
  snow,
}: {
  colors: CoverColors
  coverUrl: string | null | undefined
  playing: boolean
  smoke: boolean
  snow: boolean
}) {
  const still = useReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<Scene | null>(null)
  // The computer takes the picture away when it sleeps or its graphics restart. A new canvas brings it back
  const [round, setRound] = useState(0)
  const palette = colors.palette.join("|")
  const latestPalette = useRef(palette)
  useEffect(() => {
    latestPalette.current = palette
  })
  // Only a song without a cover is drawn from its colors
  const drawn = coverUrl ?? palette

  // Before the effects below, which fill the new scene
  useEffect(() => {
    const canvas = canvasRef.current
    const scene = canvas && createScene(canvas, smoke, snow, still)
    sceneRef.current = scene
    const onLost = () => setRound((n) => n + 1)
    canvas?.addEventListener("webglcontextlost", onLost)
    return () => {
      canvas?.removeEventListener("webglcontextlost", onLost)
      scene?.destroy()
      sceneRef.current = null
    }
  }, [smoke, snow, still, round])

  useEffect(() => {
    sceneRef.current?.setRunning(playing)
  }, [playing, smoke, snow, still, round])

  useEffect(() => {
    sceneRef.current?.setTint(toRgb(coverTones({ base: "", palette: palette.split("|") as CoverColors["palette"] }).soft))
  }, [palette, smoke, snow, still, round])

  useEffect(() => {
    if (!smoke) return
    let alive = true
    const fromPalette = () => paletteCover(latestPalette.current.split("|"))
    void (coverUrl ? photoCover(coverUrl).catch(fromPalette) : Promise.resolve(fromPalette())).then((image) => {
      if (alive) sceneRef.current?.setCover(image)
    })
    return () => {
      alive = false
    }
  }, [coverUrl, drawn, smoke, snow, still, round])

  // Another kind of picture needs a new canvas, because the old one keeps its settings
  return <canvas key={`${smoke} ${snow} ${round}`} ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
}
