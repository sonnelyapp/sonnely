"use client"

import { useEffect, useMemo, useState } from "react"

import { type CoverColors, colorsFromHue, loadCoverColors } from "@/lib/cover-colors"
import type { Track } from "@/lib/types"

/** 곡 커버의 대표색. 이미지에서 색을 다 뽑기 전에는 coverHue 색을 먼저 보여줘요 */
export function useCoverColors(track: Track | null): CoverColors {
  const hue = track?.coverHue ?? 152
  const url = track?.coverUrl
  const fallback = useMemo(() => colorsFromHue(hue), [hue])
  const [found, setFound] = useState<{ url: string; colors: CoverColors } | null>(null)

  useEffect(() => {
    if (!url) return
    let alive = true
    void loadCoverColors(url).then((colors) => {
      if (alive && colors) setFound({ url, colors })
    })
    return () => {
      alive = false
    }
  }, [url])

  return found && found.url === url ? found.colors : fallback
}
