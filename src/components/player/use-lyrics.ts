"use client"

import { useEffect, useState } from "react"

import { loadLyrics } from "@/lib/lyrics/actions"
import type { Lyrics } from "@/lib/lyrics/format"

const cache = new Map<string, Promise<Lyrics | null>>()

function fetchOnce(trackId: string): Promise<Lyrics | null> {
  let pending = cache.get(trackId)
  if (!pending) {
    pending = loadLyrics(trackId).catch(() => null)
    cache.set(trackId, pending)
  }
  return pending
}

/** 곡 가사. undefined = 불러오는 중, null = 가사 없음 */
export function useLyrics(trackId: string | undefined): Lyrics | null | undefined {
  const [found, setFound] = useState<{ id: string; lyrics: Lyrics | null } | null>(null)

  useEffect(() => {
    if (!trackId) return
    let alive = true
    void fetchOnce(trackId).then((lyrics) => {
      if (alive) setFound({ id: trackId, lyrics })
    })
    return () => {
      alive = false
    }
  }, [trackId])

  if (!trackId) return null
  return found && found.id === trackId ? found.lyrics : undefined
}
