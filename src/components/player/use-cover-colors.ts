"use client"

import { useEffect, useMemo, useState } from "react"

import { type CoverColors, colorsFromHue, loadCoverColors } from "@/lib/cover-colors"
import type { Track } from "@/lib/types"

/** Anything with a cover: a song, an album or a playlist */
export type CoverSource = Pick<Track, "coverHue" | "coverUrl" | "coverColor">

/**
 * 곡 커버의 대표색. 이미지에서 색을 다 뽑기 전에는 Apple이 알려준 커버 대표색을,
 * 그것도 없으면 coverHue 색을 먼저 보여줘요.
 */
export function useCoverColors(track: CoverSource | null): CoverColors {
  const hue = track?.coverHue ?? 152
  const known = track?.coverColor
  const url = track?.coverUrl
  const fallback = useMemo(
    () => (known ? { base: known, palette: [known, known, known] as [string, string, string] } : colorsFromHue(hue)),
    [hue, known]
  )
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
