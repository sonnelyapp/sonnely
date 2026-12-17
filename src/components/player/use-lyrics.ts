"use client"

import { useEffect, useState } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import type { MusicKitInstance } from "@/lib/apple/musickit-client"
import { STOREFRONT } from "@/lib/apple/storefront"
import type { Lyrics } from "@/lib/lyrics/format"
import { findAppleLyrics } from "@/lib/lyrics/apple"
import { type FoundLyrics, findLyrics } from "@/lib/lyrics/lrclib"
import type { Track } from "@/lib/types"

/** 곡마다 한 번만 찾아요. 실패(네트워크 오류)는 기억하지 않아서 다음에 다시 찾아요 */
const cache = new Map<string, Promise<FoundLyrics | null>>()

/**
 * 한국 스토어는 이름이 한국어라서, 못 찾으면 같은 곡의 영어 이름(아일릿 → ILLIT)으로도 찾아요.
 * 한국 스토어에서 en-US는 무시되고 한국어 이름이 와요. en-GB로 물어야 영어 이름이 와요
 */
async function englishNames(music: MusicKitInstance | null, track: Track) {
  // 보관함에만 있는 곡(i.xxx)은 카탈로그에 없어요
  if (!music || track.id.startsWith("i.")) return null
  const res = await music.api.music<{ data?: { attributes?: { name?: string; artistName?: string } }[] }>(
    `/v1/catalog/${STOREFRONT}/songs/${encodeURIComponent(track.id)}`,
    { l: "en-GB" }
  )
  const attrs = res.data.data?.[0]?.attributes
  return attrs?.name && attrs.artistName ? { title: attrs.name, artist: attrs.artistName } : null
}

/**
 * Apple 가사(로그인했을 때) → 없거나 못 받으면 LRCLIB.
 * Apple 가사에 시간이 없으면 LRCLIB에 시간 맞춘 가사가 있는지 보고 그쪽을 써요
 */
async function findBest(music: MusicKitInstance | null, track: Track): Promise<FoundLyrics | null> {
  let appleFailed = false
  const apple = await findAppleLyrics(music, track.id).catch(() => {
    appleFailed = true
    return null
  })
  if (apple?.lyrics?.synced) return apple
  const lrclib = await findLyrics(
    { title: track.title, artist: track.artistName, durationSec: track.durationSec },
    () => englishNames(music, track)
  ).catch((error: unknown) => {
    // Apple 줄글이라도 있으면 그걸 보여 주고, 둘 다 없을 때만 오류로 넘겨요 (다음에 다시 찾게)
    if (apple) return null
    throw error
  })
  const result = lrclib?.lyrics?.synced ? lrclib : (apple ?? lrclib)
  if (appleFailed && !result) throw new Error("Apple Music lyrics request failed")
  return result
}

function fetchOnce(music: MusicKitInstance | null, track: Track): Promise<FoundLyrics | null> {
  // 로그인 전에 찾은 LRCLIB 가사를 로그인 뒤에도 쓰지 않게, 로그인 여부를 키에 넣어요
  const key = `${music?.isAuthorized ? "apple" : "guest"}:${track.id}`
  let pending = cache.get(key)
  if (!pending) {
    pending = findBest(music, track)
    pending.catch(() => cache.delete(key))
    cache.set(key, pending)
  }
  return pending
}

export type LyricsState = {
  /** undefined = 찾는 중, null = 가사 없음 */
  lyrics: Lyrics | null | undefined
  /** 연주곡이라 가사가 없어요 */
  instrumental: boolean
}

/** 지금 곡의 가사. track이 없으면(라이브 라디오 등) 가사 없음 */
export function useLyrics(track: Track | null): LyricsState {
  const { music } = useAppleMusic()
  const [found, setFound] = useState<{ id: string; result: FoundLyrics | null } | null>(null)

  useEffect(() => {
    if (!track) return
    let alive = true
    fetchOnce(music, track).then(
      (result) => alive && setFound({ id: track.id, result }),
      () => alive && setFound({ id: track.id, result: null })
    )
    return () => {
      alive = false
    }
  }, [music, track])

  if (!track) return { lyrics: null, instrumental: false }
  if (!found || found.id !== track.id) return { lyrics: undefined, instrumental: false }
  return { lyrics: found.result?.lyrics ?? null, instrumental: found.result?.instrumental ?? false }
}
