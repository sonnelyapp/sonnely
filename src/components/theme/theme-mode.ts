"use client"

import { useEffect, useSyncExternalStore } from "react"

import { THEME_COLORS, THEME_STORAGE_KEY } from "@/lib/theme-script"

/** 화면 모드. 시스템 = 휴대폰·컴퓨터 설정을 따라가요 */
export const THEME_MODES = [
  { id: "system", label: "시스템" },
  { id: "light", label: "라이트" },
  { id: "dark", label: "다크" },
] as const

export type ThemeMode = (typeof THEME_MODES)[number]["id"]

const DEFAULT_MODE: ThemeMode = "system"
const SYSTEM_DARK = "(prefers-color-scheme: dark)"
const listeners = new Set<() => void>()
/** 저장이 막힌 브라우저(시크릿 모드 등)에서는 이번 방문 동안만 기억해요 */
let memory: ThemeMode | null = null

function isMode(value: unknown): value is ThemeMode {
  return THEME_MODES.some((m) => m.id === value)
}

function read(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (isMode(saved)) return saved
  } catch {
    // 아래에서 메모리 값을 써요
  }
  return memory ?? DEFAULT_MODE
}

/** 고른 모드를 화면에 반영해요: <html data-theme> + 브라우저 위쪽 막대 색 */
function apply(mode: ThemeMode) {
  const dark = mode === "dark" || (mode === "system" && window.matchMedia(SYSTEM_DARK).matches)
  const theme = dark ? "dark" : "light"
  document.documentElement.setAttribute("data-theme", theme)
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.content = THEME_COLORS[theme]
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // 다른 탭에서 바꿔도 따라 바뀌어요
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) {
      apply(read())
      listener()
    }
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

export function setThemeMode(mode: ThemeMode) {
  memory = mode
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode)
  } catch {
    // 메모리에만 남아요
  }
  apply(mode)
  listeners.forEach((l) => l())
}

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_MODE)
}

/**
 * 시스템 모드일 때 기기 설정이 바뀌면(예: 저녁에 자동으로 다크) 바로 따라가요.
 * 화면 맨 바깥(layout)에 하나만 둬요.
 */
export function ThemeWatcher() {
  const mode = useThemeMode()
  useEffect(() => {
    // 하이드레이션 첫 렌더에서는 mode 가 서버 기본값(system)이라, 저장된 값을 직접 읽어요
    const current = read()
    apply(current)
    if (current !== "system") return
    const media = window.matchMedia(SYSTEM_DARK)
    const onChange = () => apply("system")
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [mode])
  return null
}
