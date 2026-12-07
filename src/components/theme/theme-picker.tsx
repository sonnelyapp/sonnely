"use client"

import { Monitor, Moon, Sun } from "lucide-react"

import { cn } from "@/lib/utils"
import { THEME_MODES, type ThemeMode, setThemeMode, useThemeMode } from "./theme-mode"

const ICONS: Record<ThemeMode, typeof Sun> = { system: Monitor, light: Sun, dark: Moon }

/**
 * 시스템 / 라이트 / 다크 고르기.
 * full: 설정 화면용 (글자 + 아이콘), compact: 프로필 메뉴용 (작게)
 */
export function ThemePicker({ size = "full", className }: { size?: "full" | "compact"; className?: string }) {
  const mode = useThemeMode()
  const compact = size === "compact"

  return (
    <div
      role="radiogroup"
      aria-label="화면 모드"
      className={cn("grid grid-cols-3 gap-1 rounded-xl bg-muted p-1", compact && "rounded-lg p-0.5", className)}
    >
      {THEME_MODES.map((m) => {
        const Icon = ICONS[m.id]
        const on = mode === m.id
        return (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setThemeMode(m.id)}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors",
              compact ? "h-7 rounded-md text-xs" : "h-10 text-sm",
              on ? "bg-background text-foreground shadow-sm dark:bg-input/60" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className={compact ? "size-3.5" : "size-4"} aria-hidden />
            {m.label}
          </button>
        )
      })}
    </div>
  )
}
