/** Covers up to this many places from the middle are shown */
export const VISIBLE = 5

/** How many places each extra cover sits past the first neighbour */
const FAR_STEP = 0.4
/** First neighbour sits this far from the middle, in cover widths */
const NEAR_STEP = 0.9
const TURN_DEG = 52

/** CSS for a cover this many places right of the middle. Negative is left, and a fraction is between two places */
export function coverStyle(offset: number): Record<string, string> {
  const side = Math.sign(offset)
  const dist = Math.abs(offset)
  const near = Math.min(dist, 1)
  const far = Math.max(dist - 1, 0)
  const x = side * (near * NEAR_STEP + far * FAR_STEP)
  const z = -near * 0.36 - far * 0.05
  const fadeStart = VISIBLE - 1
  const opacity = dist <= fadeStart ? 1 : Math.max(0, VISIBLE - dist)
  return {
    transform: `translateX(calc(var(--sz) * ${x.toFixed(4)})) translateZ(calc(var(--sz) * ${z.toFixed(4)})) rotateY(${(-side * near * TURN_DEG).toFixed(2)}deg)`,
    "z-index": String(100 - Math.round(dist * 10)),
    opacity: opacity.toFixed(3),
    visibility: dist > VISIBLE + 0.5 ? "hidden" : "visible",
    "--dim": Math.min(near * 0.38 + far * 0.08, 0.72).toFixed(3),
  }
}
