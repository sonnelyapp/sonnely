"use client"

import { useEffect, useLayoutEffect, useRef } from "react"
import { ChevronDown } from "lucide-react"

import { restoreTheme } from "@/components/theme/theme-mode"
import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"
import styles from "./recap.module.css"

function focusable(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>("button, a[href]")].filter(
    (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden"
  )
}

/** Full-window screen above the player, like Now Playing. Esc closes it and Tab stays inside */
export function RecapShell({
  label,
  onClose,
  children,
}: {
  label: string
  onClose: () => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = ref.current
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    root?.focus({ preventScroll: true })
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const root = ref.current
      if (!root || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === "Escape") {
        e.preventDefault()
        onClose()
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "/") {
        // The player's shortcuts skip handled keys: no seeking, no song change, no jump to the search box behind
        e.preventDefault()
      } else if (e.key === "Tab") {
        const items = focusable(root)
        const from = document.activeElement
        // The focus can also be on a card, which is not a stop itself, so look for a stop on the way
        const way = e.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING
        const hasNext = items.some((el) => from !== null && (from.compareDocumentPosition(el) & way) !== 0)
        if (root.contains(from) && hasNext) return
        e.preventDefault()
        items.at(e.shiftKey ? -1 : 0)?.focus()
      }
    }
    // Capture runs before the player's own window listener
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [onClose])

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      className={cn(styles.shell, "fixed inset-0 z-[60] animate-in duration-300 fade-in motion-reduce:animate-none")}
    >
      {children}
    </div>
  )
}

/**
 * Keeps the window buttons of the desktop app visible on this screen. The app reads data-titlebar="dark", and
 * otherwise <html data-theme>, so a light card in the dark theme has to switch the theme while it is showing.
 * Set in an effect because Next keeps a left page in the DOM, where the attribute would still be found.
 */
export function useTitlebar(bright: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (bright) {
      document.documentElement.setAttribute("data-theme", "light")
      return restoreTheme
    }
    el?.setAttribute("data-titlebar", "dark")
    return () => el?.removeAttribute("data-titlebar")
  }, [bright])
  return ref
}

export function CloseButton({ onClose }: { onClose: () => void }) {
  const t = useT().recap
  return (
    <button type="button" onClick={onClose} aria-label={t.close} title={t.close} className={styles.icon}>
      <ChevronDown aria-hidden />
    </button>
  )
}
