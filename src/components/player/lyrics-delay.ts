"use client"

import { storedSetting } from "@/lib/stored-setting"

/**
 * 가사 싱크 조절 (초). 양수면 가사가 그만큼 늦게 넘어가요.
 * 블루투스 이어폰처럼 소리가 늦게 나오는 기기에서 맞춰요.
 */
export const LYRICS_DELAY_STEP = 0.1
const LIMIT = 3

// 0.1초 단위로 맞춰서 0.30000000000000004 같은 값이 안 생기게
const clamp = (value: number) => Math.round(Math.min(LIMIT, Math.max(-LIMIT, value)) * 10) / 10

const setting = storedSetting("sonnely:lyrics-delay", 0, (raw) => {
  const value = Number(raw)
  return Number.isFinite(value) ? clamp(value) : undefined
})

export const useLyricsDelay = setting.useValue

export function setLyricsDelay(value: number) {
  setting.set(clamp(value))
}

/** 지금 값에서 step만큼 옮겨요. 버튼을 빠르게 여러 번 눌러도 누른 만큼 쌓여요 */
export function nudgeLyricsDelay(step: number) {
  setLyricsDelay(setting.read() + step)
}
