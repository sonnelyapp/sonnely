"use client"

import { useSyncExternalStore } from "react"

/** 지금 재생 중 화면의 배경 스타일. 기기(브라우저)에 저장해요 */
export const NOW_PLAYING_STYLES = [
  { id: "soft", label: "기본", description: "커버 색으로 은은하게 물들어요" },
  { id: "vivid", label: "진하게", description: "커버 색이 화면 가득 칠해져요" },
  { id: "blur", label: "블러", description: "커버를 흐리게 펼쳐 배경으로 써요" },
  { id: "flow", label: "움직이는 색", description: "커버 색이 천천히 흘러다녀요" },
] as const

export type NowPlayingStyle = (typeof NOW_PLAYING_STYLES)[number]["id"]

const STORAGE_KEY = "loop:now-playing-style"
const DEFAULT_STYLE: NowPlayingStyle = "soft"
const listeners = new Set<() => void>()

function isStyle(value: unknown): value is NowPlayingStyle {
  return NOW_PLAYING_STYLES.some((s) => s.id === value)
}

function read(): NowPlayingStyle {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    return isStyle(saved) ? saved : DEFAULT_STYLE
  } catch {
    return DEFAULT_STYLE
  }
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

export function setNowPlayingStyle(style: NowPlayingStyle) {
  try {
    window.localStorage.setItem(STORAGE_KEY, style)
  } catch {
    // 저장이 막힌 브라우저(시크릿 모드 등)는 이번 화면에서만 바뀌지 않아요
  }
  listeners.forEach((l) => l())
}

export function useNowPlayingStyle(): NowPlayingStyle {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_STYLE)
}
