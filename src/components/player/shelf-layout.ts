/** Covers up to this many places from the middle are shown */
export const VISIBLE = 4

const REFLECTION = "below 3px linear-gradient(transparent 62%, rgb(0 0 0 / 0.32))"

/** CSS for a cover this many places right of the middle. Negative is left, and a fraction is between two places */
export function coverStyle(offset: number): Record<string, string> {
  const side = Math.sign(offset)
  const dist = Math.abs(offset)
  const near = Math.min(dist, 1)
  const far = Math.max(dist - 1, 0)
  // The covers beside the middle stand well apart, and the ones after them overlap closely
  const x = side * (near * 0.66 + far * 0.2)
  const z = -near * 0.42 - far * 0.04
  return {
    transform: `translateX(calc(var(--sz) * ${x.toFixed(4)})) translateZ(calc(var(--sz) * ${z.toFixed(4)})) rotateY(${(-side * near * 58).toFixed(2)}deg)`,
    "z-index": String(100 - Math.round(dist * 10)),
    opacity: dist > VISIBLE - 0.5 ? "0" : "1",
    visibility: dist > VISIBLE + 0.5 ? "hidden" : "visible",
    // Reflections are slow to draw, so only the covers near the middle have one (Chrome and Safari)
    "-webkit-box-reflect": dist < 2.5 ? REFLECTION : "none",
    "--dim": Math.min(near * 0.38 + far * 0.05, 0.6).toFixed(3),
  }
}
