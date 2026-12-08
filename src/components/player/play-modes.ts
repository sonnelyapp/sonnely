import { storedSetting } from "@/lib/stored-setting"

/** 반복 재생: 끄기 → 전체 반복 → 한 곡 반복 → 끄기 순서로 바뀌어요 */
export type RepeatMode = "off" | "all" | "one"

export type PlayModes = { shuffle: boolean; repeat: RepeatMode }

export const DEFAULT_PLAY_MODES: PlayModes = { shuffle: false, repeat: "off" }

const REPEAT_ORDER: RepeatMode[] = ["off", "all", "one"]

export function nextRepeat(mode: RepeatMode): RepeatMode {
  return REPEAT_ORDER[(REPEAT_ORDER.indexOf(mode) + 1) % REPEAT_ORDER.length]
}

/** MusicKit 반복 값 (0 끄기, 1 한 곡, 2 전체) */
export function repeatToMusicKit(mode: RepeatMode): 0 | 1 | 2 {
  return mode === "one" ? 1 : mode === "all" ? 2 : 0
}

export function repeatFromMusicKit(value: number): RepeatMode {
  return value === 1 ? "one" : value === 2 ? "all" : "off"
}

export const REPEAT_LABEL: Record<RepeatMode, string> = {
  off: "반복 끄기 상태",
  all: "전체 반복 중",
  one: "한 곡 반복 중",
}

/** 다음에 열어도 셔플·반복이 그대로 남아요 */
const setting = storedSetting<PlayModes>(
  "sonnely:play-modes",
  DEFAULT_PLAY_MODES,
  (raw) => {
    try {
      const saved = JSON.parse(raw) as Partial<PlayModes> | null
      return {
        shuffle: saved?.shuffle === true,
        repeat: REPEAT_ORDER.find((m) => m === saved?.repeat) ?? "off",
      }
    } catch {
      return undefined
    }
  },
  JSON.stringify
)

export const loadPlayModes = setting.read
export const savePlayModes = setting.set
