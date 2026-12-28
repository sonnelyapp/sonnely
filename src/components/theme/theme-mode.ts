"use client"

import { useEffect } from "react"

import { storedSetting } from "@/lib/stored-setting"
import { THEME_COLORS, THEME_STORAGE_KEY } from "@/lib/theme-script"

/** 화면 모드. 시스템 = 휴대폰·컴퓨터 설정을 따라가요 (이름은 사전 settings.theme 에 있어요) */
export const THEME_MODES = ["system", "light", "dark"] as const

export type ThemeMode = (typeof THEME_MODES)[number]

const SYSTEM_DARK = "(prefers-color-scheme: dark)"

const setting = storedSetting<ThemeMode>(THEME_STORAGE_KEY, "system", (raw) => THEME_MODES.find((m) => m === raw))

/** 고른 모드를 화면에 반영해요: <html data-theme> + 브라우저 위쪽 막대 색 */
function apply(mode: ThemeMode) {
  const dark = mode === "dark" || (mode === "system" && window.matchMedia(SYSTEM_DARK).matches)
  const theme = dark ? "dark" : "light"
  document.documentElement.setAttribute("data-theme", theme)
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.content = THEME_COLORS[theme]
  })
}

export const useThemeMode = setting.useValue

export function setThemeMode(mode: ThemeMode) {
  setting.set(mode)
  apply(mode)
}

/** Puts the saved theme back after a screen changed <html data-theme> for itself */
export function restoreTheme() {
  apply(setting.read())
}

/**
 * 시스템 모드일 때 기기 설정이 바뀌면(예: 저녁에 자동으로 다크) 바로 따라가요.
 * 화면 맨 바깥(layout)에 하나만 둬요.
 */
export function ThemeWatcher() {
  const mode = useThemeMode()
  useEffect(() => {
    // 하이드레이션 첫 렌더에서는 mode 가 서버 기본값(system)이라, 저장된 값을 직접 읽어요
    const current = setting.read()
    apply(current)
    if (current !== "system") return
    const media = window.matchMedia(SYSTEM_DARK)
    const onChange = () => apply("system")
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [mode])
  return null
}
