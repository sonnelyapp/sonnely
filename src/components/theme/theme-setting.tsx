"use client"

import { useRef } from "react"
import { Check } from "lucide-react"

import { SettingsRow, SettingsSheet } from "@/components/settings/settings-ui"
import { useT } from "@/lib/i18n/locale"
import { THEME_MODES, type ThemeMode, setThemeMode, useThemeMode } from "./theme-mode"

/** 설정 > 앱: "화면 모드 · 시스템 >" 한 줄. 누르면 선택창이 떠요 */
export function ThemeSetting() {
  const mode = useThemeMode()
  const t = useT().settings.theme
  const dialogRef = useRef<HTMLDialogElement>(null)
  const sheetLabel: Record<ThemeMode, string> = { system: t.systemSheet, light: t.light, dark: t.dark }

  const pick = (next: ThemeMode) => {
    setThemeMode(next)
    dialogRef.current?.close()
  }

  return (
    <div>
      <SettingsRow
        label={t.label}
        value={mode === "system" ? t.system : sheetLabel[mode]}
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      />
      <SettingsSheet ref={dialogRef} id="theme-dialog-title" title={t.label}>
        <div role="radiogroup" aria-labelledby="theme-dialog-title">
          {THEME_MODES.map((m) => {
            const on = m === mode
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => pick(m)}
                className="flex min-h-12 w-full items-center rounded-lg px-3 text-[15px] transition-colors hover:bg-muted/60"
              >
                {sheetLabel[m]}
                {on && <Check className="ml-auto size-[18px]" strokeWidth={2.6} aria-hidden />}
              </button>
            )
          })}
        </div>
      </SettingsSheet>
    </div>
  )
}
