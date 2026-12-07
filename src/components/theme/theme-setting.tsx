"use client"

import { useRef } from "react"
import { Check } from "lucide-react"

import { SettingsRow, SettingsSheet } from "@/components/settings/settings-ui"
import { THEME_MODES, type ThemeMode, setThemeMode, useThemeMode } from "./theme-mode"

const SHEET_LABEL: Record<ThemeMode, string> = { system: "시스템 설정 사용", light: "라이트", dark: "다크" }

/** 설정 > 앱: "화면 모드 · 시스템 >" 한 줄. 누르면 선택창이 떠요 */
export function ThemeSetting() {
  const mode = useThemeMode()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const current = THEME_MODES.find((m) => m.id === mode) ?? THEME_MODES[0]

  const pick = (next: ThemeMode) => {
    setThemeMode(next)
    dialogRef.current?.close()
  }

  return (
    <div>
      <SettingsRow
        label="화면 모드"
        value={current.label}
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      />
      <SettingsSheet ref={dialogRef} id="theme-dialog-title" title="화면 모드">
        <div role="radiogroup" aria-labelledby="theme-dialog-title">
          {THEME_MODES.map((m) => {
            const on = m.id === mode
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => pick(m.id)}
                className="flex min-h-12 w-full items-center rounded-lg px-3 text-[15px] transition-colors hover:bg-muted/60"
              >
                {SHEET_LABEL[m.id]}
                {on && <Check className="ml-auto size-[18px]" strokeWidth={2.6} aria-hidden />}
              </button>
            )
          })}
        </div>
      </SettingsSheet>
    </div>
  )
}
