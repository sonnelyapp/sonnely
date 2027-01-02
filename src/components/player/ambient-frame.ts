/** Enough for slow light and falling snow, and the graphics card rests between two pictures */
const FRAME_MS = 1000 / 30

type Paint = (passedMs: number) => void

const painters = new Set<Paint>()
let frame = 0
let last = 0

function loop(now: number) {
  frame = requestAnimationFrame(loop)
  const passed = now - last
  if (passed < FRAME_MS - 3) return
  last = now
  for (const paint of painters) paint(Math.min(passed, 100))
}

/**
 * Calls paint about 30 times a second. Every full screen picture uses this one clock: when they change in the same
 * frame, the browser puts the screen together once instead of once for each of them.
 */
export function onAmbientFrame(paint: Paint): () => void {
  painters.add(paint)
  if (painters.size === 1) {
    last = performance.now()
    frame = requestAnimationFrame(loop)
  }
  return () => {
    painters.delete(paint)
    if (painters.size === 0) cancelAnimationFrame(frame)
  }
}
