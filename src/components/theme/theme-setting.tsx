"use client"

import { useRef } from "react"
import { Check, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { THEME_MODES, type ThemeMode, setThemeMode, useThemeMode } from "./theme-mode"

const SHEET_LABEL: Record<ThemeMode, string> = { system: "시스템 설정 사용", light: "라이트", dark: "다크" }

/**
 * 설정 > 앱: "화면 모드 · 시스템 >" 한 줄. 누르면 선택창이 떠요
 * (휴대폰은 아래에서 올라오고, 넓은 화면은 가운데에 떠요)
 */
export function ThemeSetting() {
  const mode = useThemeMode()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const current = THEME_MODES.find((m) => m.id === mode) ?? THEME_MODES[0]

  const pick = (next: ThemeMode) => {
    setThemeMode(next)
    dialogRef.current?.close()
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
        className="flex min-h-13 w-full items-center px-4 text-[15px] transition-colors hover:bg-muted/60"
      >
        화면 모드
        <span className="ml-auto flex items-center gap-0.5 text-sm text-muted-foreground">
          {current.label}
          <ChevronRight className="size-4" aria-hidden />
        </span>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="theme-dialog-title"
        // 바깥(어두운 부분)을 누르면 닫혀요
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close()
        }}
        className={cn(
          "m-0 mt-auto w-full max-w-none rounded-t-2xl bg-popover p-0 text-popover-foreground shadow-2xl backdrop:bg-black/55",
          "animate-in duration-200 fade-in slide-in-from-bottom-8",
          "md:m-auto md:max-w-sm md:rounded-2xl md:slide-in-from-bottom-0 md:zoom-in-95"
        )}
      >
        <div className="px-2 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-2">
          <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-muted-foreground/40 md:hidden" aria-hidden />
          <h2 id="theme-dialog-title" className="px-3 pt-1.5 pb-2.5 text-base font-extrabold">
            화면 모드
          </h2>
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
        </div>
      </dialog>
    </>
  )
}
