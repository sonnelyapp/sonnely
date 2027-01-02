import { storedFlag, storedSetting } from "@/lib/stored-setting"
import type { Hsv } from "./tones"

const fraction = (key: string, fallback: number) =>
  storedSetting<number>(key, fallback, (raw) => {
    const n = Number(raw)
    return raw !== "" && n >= 0 && n <= 1 ? n : undefined
  })
/** Kept as hue, saturation and value, so the hue survives when the brightness goes to zero */
const color = (key: string, fallback: Hsv) =>
  storedSetting<Hsv>(
    key,
    fallback,
    (raw) => {
      const [h, s, v] = raw.split(" ").map(Number)
      return h >= 0 && h <= 360 && s >= 0 && s <= 1 && v >= 0 && v <= 1 ? { h, s, v } : undefined
    },
    ({ h, s, v }) => `${h} ${s} ${v}`
  )
const oneOf = <T extends string>(key: string, fallback: T, options: readonly T[]) =>
  storedSetting<T>(key, fallback, (raw) => options.find((option) => option === raw))

export const GLOW_MOTIONS = ["flow", "music", "calm", "still"] as const
export type GlowMotion = (typeof GLOW_MOTIONS)[number]
export const GLOW_SHADES = ["1", "2", "3"] as const
export type GlowShades = (typeof GLOW_SHADES)[number]

/** Light around the edge of the now playing screen */
export const glowOn = storedFlag("sonnely:glow", true)
export const glowMotion = oneOf<GlowMotion>("sonnely:glow-motion", "flow", GLOW_MOTIONS)
/** How many colors run around the frame */
export const glowShades = oneOf<GlowShades>("sonnely:glow-shades", "2", GLOW_SHADES)
export const glowThickness = fraction("sonnely:glow-thickness", 0.5)
export const glowBrightness = fraction("sonnely:glow-brightness", 0.9)
/** Off: colors from the cover. On: the colors below */
export const glowOwnColors = storedFlag("sonnely:glow-own-colors", false)
export const glowColors = [
  color("sonnely:glow-first", { h: 4, s: 0.7, v: 1 }),
  color("sonnely:glow-second", { h: 259, s: 0.58, v: 1 }),
  color("sonnely:glow-third", { h: 196, s: 0.65, v: 1 }),
] as const
