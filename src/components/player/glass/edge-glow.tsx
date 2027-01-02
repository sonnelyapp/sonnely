"use client"

import { useEffect, useRef } from "react"

import { estimateTempo } from "@/lib/audio/tempo"
import type { CoverColors } from "@/lib/cover-colors"
import type { Track } from "@/lib/types"
import { usePlayer } from "../player-context"
import { useReducedMotion } from "../use-reduced-motion"
import {
  glowBrightness,
  glowColors,
  type GlowMotion,
  glowMotion,
  glowOn,
  glowOwnColors,
  glowShades,
  glowThickness,
} from "./glow-settings"
import { coverTones, hsvToRgb, type Rgb } from "./tones"

/** Only this much along each side is drawn. The middle of the screen stays empty */
const BAND_PX = 200
const FRAME_MS = 1000 / 32
/** How fast the waves run around the frame */
const SPEED: Record<GlowMotion, number> = { flow: 1, music: 1.2, calm: 0.35, still: 0 }

const VERTEX = "attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }"

/**
 * A thin bar of light that hugs the edge, with a soft fall-off into the screen.
 * Slow waves run around the frame, so parts of it are bright while others are off.
 * pulse makes the whole frame flash with the beat, even gives every part the same light.
 */
const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time, thick, bright, beat, band, pulse, even, shades;
uniform vec3 first, second, third;
float near(float turn, float i) { return pow(0.5 + 0.5 * cos(turn - i * 6.28319 / max(shades, 2.0)), 1.6); }
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 p = gl_FragCoord.xy, mid = size * 0.5;
  float r = 10.0;
  vec2 q = abs(p - mid) - mid + r;
  float d = r - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
  vec2 c = (p - mid) / mid;
  float s = atan(c.y, c.x);
  float wave = 0.50 * sin(s - time * 0.33)
             + 0.34 * sin(s * 2.0 + time * 0.47 + 1.3)
             + 0.26 * sin(s * 3.0 - time * 0.61 + 4.1);
  float amp = smoothstep(-0.2, 0.8, wave + beat * 0.14);
  amp = mix(amp, 0.84, even);
  amp = mix(amp, amp * 0.5 + beat * 0.62, pulse);
  float width = (1.6 + thick * 9.0) * (0.4 + 0.6 * amp) * (1.0 + 0.45 * pulse * beat);
  float core = 1.0 - smoothstep(width - 0.8, width + 1.4, d);
  float reach = 5.0 + thick * 34.0;
  float halo = 0.50 * exp(-max(d - width, 0.0) / reach) + 0.20 * exp(-max(d - width, 0.0) / (reach * 3.2));
  float light = amp * (core * 0.9 + halo * (0.8 + (0.45 + 0.6 * pulse) * beat)) * bright;
  light *= smoothstep(band, band * 0.45, d);
  float turn = s + time * 0.21;
  float a = near(turn, 0.0), b = near(turn, 1.0), c3 = shades > 2.5 ? near(turn, 2.0) : 0.0;
  vec3 tint = (first * a + second * b + third * c3) / (a + b + c3);
  tint = mix(tint, vec3(1.0), core * 0.28);
  vec3 rgb = tint * light + (grain(p + fract(time)) - 0.5) / 200.0 * step(0.004, light);
  gl_FragColor = vec4(rgb, clamp(light * 0.8, 0.0, 1.0));
}`

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

/** Four strips, two triangles each, as clip-space points */
function strips(width: number, height: number): Float32Array {
  const x = 1 - (2 * Math.min(BAND_PX, width / 2)) / width
  const y = 1 - (2 * Math.min(BAND_PX, height / 2)) / height
  const quad = (l: number, b: number, r: number, t: number) => [l, b, r, b, l, t, l, t, r, b, r, t]
  return new Float32Array([...quad(-1, y, 1, 1), ...quad(-1, -1, 1, -y), ...quad(-1, -y, -x, y), ...quad(x, -y, 1, y)])
}

type Live = {
  thick: number
  bright: number
  colors: Rgb[]
  shades: number
  motion: GlowMotion
  playing: boolean
  readTime: () => number
}

export function EdgeGlow({ track, colors }: { track: Track; colors: CoverColors }) {
  return glowOn.useValue() ? <GlowCanvas track={track} colors={colors} /> : null
}

function GlowCanvas({ track, colors }: { track: Track; colors: CoverColors }) {
  const { isPlaying, readPlaybackTime } = usePlayer()
  const reduce = useReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const thick = glowThickness.useValue()
  const bright = glowBrightness.useValue()
  const own = glowOwnColors.useValue()
  const first = glowColors[0].useValue()
  const second = glowColors[1].useValue()
  const third = glowColors[2].useValue()
  const shades = Number(glowShades.useValue())
  const motion = glowMotion.useValue()
  const tempo = useRef<number | null>(null)
  const live = useRef<Live | null>(null)

  useEffect(() => {
    const picked = own ? [first, second, third].map(hsvToRgb) : coverTones(colors).glow
    live.current = {
      thick,
      bright,
      colors: shades === 1 ? [picked[0], picked[0], picked[0]] : picked,
      shades,
      motion,
      playing: isPlaying,
      readTime: readPlaybackTime,
    }
  })

  // The playing sound is protected and cannot be read, so the speed comes from the open 30-second preview
  useEffect(() => {
    tempo.current = null
    if (!track.previewUrl) return
    let alive = true
    void estimateTempo(track.previewUrl).then((bpm) => {
      if (alive) tempo.current = bpm
    })
    return () => {
      alive = false
    }
  }, [track.previewUrl])

  useEffect(() => {
    const canvas = canvasRef.current
    const gl = canvas?.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" })
    const program = gl && createProgram(gl)
    if (!canvas || !gl || !program) return
    gl.useProgram(program)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.enableVertexAttribArray(0)
    gl.bindAttribLocation(program, 0, "at")
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const at = (name: string) => gl.getUniformLocation(program, name)
    const uniforms = {
      size: at("size"),
      time: at("time"),
      thick: at("thick"),
      bright: at("bright"),
      beat: at("beat"),
      band: at("band"),
      first: at("first"),
      second: at("second"),
      third: at("third"),
      shades: at("shades"),
      pulse: at("pulse"),
      even: at("even"),
    }

    const resize = () => {
      canvas.width = canvas.clientWidth
      canvas.height = canvas.clientHeight
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.bufferData(gl.ARRAY_BUFFER, strips(canvas.width, canvas.height), gl.STATIC_DRAW)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    const shown = { bright: 0, pulse: 0, even: 0, colors: null as Rgb[] | null }
    let clock = 12
    let last = performance.now()
    let frame = 0

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      const passed = now - last
      if (passed < FRAME_MS || document.visibilityState === "hidden" || !live.current || !canvas.width) return
      last = now
      const { thick, bright, colors, shades, motion, playing, readTime } = live.current
      const step = Math.min(0.1, passed / 1000)
      if (!reduce) clock += step * SPEED[motion] * (playing ? 1 : 0.15)
      // Everything glides to its new value, so a new song or a pause never jumps
      const ease = 1 - Math.exp(-step * 3)
      shown.bright += (bright * (playing ? 1 : 0.45) - shown.bright) * ease
      shown.colors = (shown.colors ?? colors).map(
        (rgb, i) => rgb.map((v, k) => v + (colors[i][k] - v) * ease) as Rgb
      )
      const beatSec = tempo.current ? 60 / tempo.current : 0
      const beats = playing && beatSec > 0 && !reduce && (motion === "flow" || motion === "music")
      shown.pulse += ((beats && motion === "music" ? 1 : 0) - shown.pulse) * ease
      shown.even += ((motion === "still" ? 1 : 0) - shown.even) * ease
      const beat = beats ? (1 - (readTime() % beatSec) / beatSec) ** 2.4 : 0

      gl.uniform2f(uniforms.size, canvas.width, canvas.height)
      gl.uniform1f(uniforms.time, clock)
      gl.uniform1f(uniforms.thick, thick)
      gl.uniform1f(uniforms.bright, shown.bright)
      gl.uniform1f(uniforms.beat, beat)
      gl.uniform1f(uniforms.band, BAND_PX)
      gl.uniform1f(uniforms.shades, shades)
      gl.uniform1f(uniforms.pulse, shown.pulse)
      gl.uniform1f(uniforms.even, shown.even)
      const places = [uniforms.first, uniforms.second, uniforms.third]
      shown.colors.forEach((rgb, i) => gl.uniform3f(places[i], rgb[0] / 255, rgb[1] / 255, rgb[2] / 255))
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 24)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      gl.deleteProgram(program)
      gl.deleteBuffer(buffer)
      // A browser only allows a few of these at a time. The canvas is still in use when only a setting changed
      if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext()
    }
  }, [reduce])

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 z-40 size-full" />
}
