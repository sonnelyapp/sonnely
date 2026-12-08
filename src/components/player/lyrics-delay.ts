"use client"

import { useSyncExternalStore } from "react"

/**
 * 가사 싱크 조절 (초). 양수면 가사가 그만큼 늦게 넘어가요.
 * 블루투스 이어폰처럼 소리가 늦게 나오는 기기에서 맞춰요. 기기(브라우저)에 저장해요
 */
export const LYRICS_DELAY_STEP = 0.1
const LIMIT = 3
const STORAGE_KEY = "sonnely:lyrics-delay"
const listeners = new Set<() => void>()
/** 저장이 막힌 브라우저(시크릿 모드 등)에서는 이번 방문 동안만 기억해요 */
let memory: number | null = null

function clamp(value: number): number {
  // 0.1초 단위로 맞춰서 0.30000000000000004 같은 값이 안 생기게
  return Math.round(Math.min(LIMIT, Math.max(-LIMIT, value)) * 10) / 10
}

function read(): number {
  try {
    const saved = Number(window.localStorage.getItem(STORAGE_KEY))
    if (Number.isFinite(saved)) return clamp(saved)
  } catch {
    // 아래에서 메모리 값을 써요
  }
  return memory ?? 0
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

export function setLyricsDelay(value: number) {
  const next = clamp(value)
  memory = next
  try {
    window.localStorage.setItem(STORAGE_KEY, String(next))
  } catch {
    // 메모리에만 남아요
  }
  listeners.forEach((l) => l())
}

/** 지금 값에서 step만큼 옮겨요. 버튼을 빠르게 여러 번 눌러도 누른 만큼 쌓여요 */
export function nudgeLyricsDelay(step: number) {
  setLyricsDelay(read() + step)
}

export function useLyricsDelay(): number {
  return useSyncExternalStore(subscribe, read, () => 0)
}
