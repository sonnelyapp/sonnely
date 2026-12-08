"use client"

import { useSyncExternalStore } from "react"

/** 지금 재생 중 화면의 모드. 화면 구성 자체가 달라요. 기기(브라우저)에 저장해요 */
export const NOW_PLAYING_MODES = [
  { id: "classic", label: "기본", description: "커버와 다음 곡 목록" },
  { id: "immersive", label: "몰입", description: "커버가 화면 전체를 채워요" },
  { id: "vinyl", label: "바이닐", description: "LP판이 돌아가요" },
  { id: "lyrics", label: "가사", description: "가사가 화면을 채워요" },
] as const

export type NowPlayingMode = (typeof NOW_PLAYING_MODES)[number]["id"]

const STORAGE_KEY = "sonnely:now-playing-mode"
const DEFAULT_MODE: NowPlayingMode = "classic"
const listeners = new Set<() => void>()
/** 저장이 막힌 브라우저(시크릿 모드 등)에서는 이번 방문 동안만 기억해요 */
let memory: NowPlayingMode | null = null

function isMode(value: unknown): value is NowPlayingMode {
  return NOW_PLAYING_MODES.some((m) => m.id === value)
}

function read(): NowPlayingMode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (isMode(saved)) return saved
  } catch {
    // 아래에서 메모리 값을 써요
  }
  return memory ?? DEFAULT_MODE
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // 다른 탭에서 바꿔도 따라 바뀌어요
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

export function setNowPlayingMode(mode: NowPlayingMode) {
  memory = mode
  try {
    window.localStorage.setItem(STORAGE_KEY, mode)
  } catch {
    // 메모리에만 남아요
  }
  listeners.forEach((l) => l())
}

export function useNowPlayingMode(): NowPlayingMode {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_MODE)
}
