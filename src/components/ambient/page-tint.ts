"use client"

import { useEffect, useSyncExternalStore } from "react"

import type { CoverSource } from "@/components/player/use-cover-colors"

/** The cover that lights the page. A faint one only counts while no song is playing */
type Tint = CoverSource & { faint: boolean }

let tint: Tint | null = null
const listeners = new Set<() => void>()

function setTint(next: Tint | null) {
  tint = next
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const usePageTint = () => useSyncExternalStore(subscribe, () => tint, () => null)

/** Put this on a page to light it with the colors of a cover */
export function PageTint({ hue, src, faint = false }: { hue: number; src?: string; faint?: boolean }) {
  useEffect(() => {
    const mine = { coverHue: hue, coverUrl: src, faint }
    setTint(mine)
    return () => {
      // The next page may have set its own already
      if (tint === mine) setTint(null)
    }
  }, [hue, src, faint])
  return null
}
