"use client"

import { useEffect, useState } from "react"

import { loadCoverColors } from "@/lib/cover-colors"
import { cardColors, hueColor } from "@/lib/recap/card-colors"

/** Background from a cover that white text can be read on. Uses the hue until the cover is read */
export function useCoverColor(url: string | undefined, hue: number): string {
  const [read, setRead] = useState<{ url: string; color: string } | null>(null)
  useEffect(() => {
    if (!url) return
    let alive = true
    void loadCoverColors(url).then((colors) => {
      if (alive && colors) setRead({ url, color: colors.base })
    })
    return () => {
      alive = false
    }
  }, [url])
  return cardColors(read && read.url === url ? read.color : hueColor(hue), "vivid").background
}
