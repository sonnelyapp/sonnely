const WINTER_MONTHS = [11, 0, 1]

/** December, January, and February by the computer's local date. */
export const isWinter = (date: Date) => WINTER_MONTHS.includes(date.getMonth())

const lerp = (a: number, b: number, k: number) => a + (b - a) * k

type Flake = {
  x: number
  y: number
  z: number
  near: boolean
  r: number
  alpha: number
  fall: number
  sway: number
  rate: number
  phase: number
}

export type Snow = {
  setRunning: (on: boolean) => void
  destroy: () => void
}

/** Soft round flake, drawn once and scaled for every flake */
function makeSprite(stops: [number, number][]) {
  const c = document.createElement("canvas")
  c.width = c.height = 64
  const g = c.getContext("2d")
  if (!g) return c
  const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [at, alpha] of stops) fill.addColorStop(at, `rgb(255 255 255 / ${alpha})`)
  g.fillStyle = fill
  g.fillRect(0, 0, 64, 64)
  return c
}

function makeFlake(w: number, h: number): Flake {
  // A few large out-of-focus flakes close to the viewer, many small ones far away
  const near = Math.random() < 0.06
  const z = near ? 1 : Math.random() ** 1.5
  return {
    x: Math.random() * w,
    y: Math.random() * h,
    z,
    near,
    r: near ? lerp(11, 19, Math.random()) : lerp(2.2, 7.2, z),
    alpha: near ? lerp(0.12, 0.2, Math.random()) : lerp(0.38, 0.78, z),
    fall: near ? lerp(58, 78, Math.random()) : lerp(18, 50, z) * lerp(0.85, 1.15, Math.random()),
    sway: lerp(5, 17, z) * lerp(0.6, 1.2, Math.random()),
    rate: lerp(0.35, 0.8, Math.random()),
    phase: Math.random() * Math.PI * 2,
  }
}

export function createSnow(canvas: HTMLCanvasElement): Snow {
  const ctx = canvas.getContext("2d")
  if (!ctx) {
    return {
      setRunning() {},
      destroy() {},
    }
  }
  const small = makeSprite([[0, 1], [0.3, 0.9], [0.6, 0.4], [1, 0]])
  const large = makeSprite([[0, 0.9], [0.55, 0.7], [1, 0]])
  let w = 0
  let h = 0
  const flakes: Flake[] = []
  let frame = 0
  let last = 0
  let time = Math.random() * 100
  let speed = 0
  let shown = 0
  let running = false

  function resize() {
    const nw = canvas.clientWidth
    const nh = canvas.clientHeight
    if (!nw || !nh || !ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    canvas.width = Math.round(nw * dpr)
    canvas.height = Math.round(nh * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    // Keep the flakes that are already falling; only the count follows the window size
    if (w && h) for (const f of flakes) { f.x *= nw / w; f.y *= nh / h }
    w = nw
    h = nh
    const count = Math.min(200, Math.max(40, Math.round((w * h) / 6500)))
    while (flakes.length < count) flakes.push(makeFlake(w, h))
    flakes.length = count
    draw()
  }

  function draw() {
    if (!ctx) return
    ctx.clearRect(0, 0, w, h)
    for (const f of flakes) {
      const x = f.x + Math.sin(time * f.rate + f.phase) * f.sway
      ctx.globalAlpha = f.alpha * shown
      ctx.drawImage(f.near ? large : small, x - f.r, f.y - f.r, f.r * 2, f.r * 2)
    }
  }

  function step(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    // Ease in and out so pausing the song lets the snow hang in the air instead of freezing
    speed += ((running ? 1 : 0) - speed) * Math.min(1, dt * 2.4)
    shown = Math.min(1, shown + dt / 1.2)
    time += dt * speed
    const wind = Math.sin(time * 0.17) * 9 + Math.sin(time * 0.41 + 1.3) * 5
    for (const f of flakes) {
      f.y += f.fall * dt * speed
      f.x += wind * lerp(0.35, 1, f.z) * dt * speed
      const pad = f.r + f.sway
      if (f.y - f.r > h) {
        f.y = -f.r
        f.x = Math.random() * w
      }
      if (f.x < -pad) f.x += w + pad * 2
      else if (f.x > w + pad) f.x -= w + pad * 2
    }
    draw()
    frame = running || speed > 0.01 || shown < 1 ? requestAnimationFrame(step) : 0
  }

  function setRunning(on: boolean) {
    running = on
    if (!frame) {
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  return {
    setRunning,
    destroy() {
      cancelAnimationFrame(frame)
      observer.disconnect()
    },
  }
}
