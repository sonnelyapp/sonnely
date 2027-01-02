"use client"

import { useEffect, useRef } from "react"

import { useT } from "@/lib/i18n/locale"

const quietButton =
  "h-9 shrink-0 rounded-full px-2 text-[13px] font-semibold whitespace-nowrap outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:px-3 sm:text-sm"

/**
 * 곡 고르기 모드의 아래 막대. 재생 막대 바로 위(휴대폰은 아래 탭·재생 막대 위)에 붙어요.
 * Esc 와 "취소"는 아무것도 바꾸지 않고 끝내요.
 */
export function SelectBar({
  count,
  allSelected,
  onToggleAll,
  onCancel,
  onPlay,
}: {
  count: number
  allSelected: boolean
  onToggleAll: () => void
  onCancel: (fromKeyboard: boolean) => void
  onPlay: () => void
}) {
  const t = useT().collection
  const cancelRef = useRef(onCancel)
  useEffect(() => {
    cancelRef.current = onCancel
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return
      // Esc belongs to whatever is open on top (now playing, a menu) or to a text field
      if (document.querySelector('[role="dialog"], [role="menu"]')) return
      if (e.target instanceof Element && e.target.closest('input:not([type="checkbox"]), textarea')) return
      cancelRef.current(true)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return (
    <div
      role="region"
      aria-label={t.pickSongs}
      className="fixed inset-x-0 bottom-[calc(var(--tabbar-h)+var(--player-h))] z-30 border-t bg-popover/95 backdrop-blur-xl md:right-5 md:bottom-[max(1rem,calc(var(--player-h)-0.5rem))] md:left-[calc(var(--sidebar-w)+1.25rem)] md:rounded-3xl md:border md:shadow-lg md:shadow-black/10"
    >
      <div className="flex h-14 items-center gap-1 px-2.5 max-[359px]:h-auto max-[359px]:flex-wrap max-[359px]:justify-end max-[359px]:py-2 sm:gap-2 sm:px-3 md:px-4">
        <p role="status" className="mr-auto min-w-0 text-[13px] leading-tight font-semibold tabular-nums sm:text-sm">
          {t.selectedCount(count)}
        </p>
        <button type="button" onClick={onToggleAll} className={quietButton}>
          {allSelected ? t.deselectAll : t.selectAll}
        </button>
        {/* detail is 0 when a button is pressed with the keyboard */}
        <button type="button" onClick={(e) => onCancel(e.detail === 0)} className={quietButton}>
          {t.cancel}
        </button>
        <button
          type="button"
          onClick={onPlay}
          disabled={count === 0}
          className="h-9 shrink-0 rounded-full bg-primary px-3 text-[13px] font-bold whitespace-nowrap text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-50 sm:px-4 sm:text-sm"
        >
          {t.repeatSelected(count)}
        </button>
      </div>
    </div>
  )
}
