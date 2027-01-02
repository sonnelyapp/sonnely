import { storedFlag, storedSetting } from "@/lib/stored-setting"

const fraction = (key: string, fallback: number) =>
  storedSetting<number>(key, fallback, (raw) => {
    const n = Number(raw)
    return raw !== "" && n >= 0 && n <= 1 ? n : undefined
  })
const color = (key: string, fallback: string) =>
  storedSetting<string>(key, fallback, (raw) => (/^#[0-9a-f]{6}$/i.test(raw) ? raw : undefined))

/** Light around the edge of the now playing screen */
export const glowOn = storedFlag("sonnely:glow", true)
export const glowThickness = fraction("sonnely:glow-thickness", 0.5)
export const glowBrightness = fraction("sonnely:glow-brightness", 0.9)
/** Off: colors from the cover. On: the two colors below */
export const glowOwnColors = storedFlag("sonnely:glow-own-colors", false)
export const glowFirst = color("sonnely:glow-first", "#ff5a4d")
export const glowSecond = color("sonnely:glow-second", "#9b6bff")
