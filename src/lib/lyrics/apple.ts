/**
 * Apple Music 가사 찾기 (로그인한 사용자만).
 * 공식 키로는 가사를 안 줘서 우리 서버(/api/apple-music/lyrics)를 거쳐 웹 플레이어처럼 물어봐요.
 * 로그인 안 함·가사 없음이면 null, 요청 실패는 오류로 처리해요.
 */

import { resolveMusicUserToken } from "@/lib/apple/me-client"
import type { MusicKitInstance } from "@/lib/apple/musickit-client"

import type { FoundLyrics } from "./lrclib"
import { parseTtml } from "./ttml"

export async function findAppleLyrics(
  music: MusicKitInstance | null,
  songId: string,
  signal?: AbortSignal
): Promise<FoundLyrics | null> {
  // 보관함에만 있는 곡(i.xxx)·로그인 전에는 물을 수 없어요
  if (!music?.isAuthorized || !/^\d+$/.test(songId)) return null
  const userToken = await resolveMusicUserToken(music).catch(() => null)
  if (!userToken) return null
  const res = await fetch(`/api/apple-music/lyrics/${songId}`, {
    headers: { "Music-User-Token": userToken },
    cache: "no-store",
    signal,
  })
  if (!res.ok) throw new Error(`Apple Music lyrics request failed (${res.status})`)
  const { ttml } = (await res.json()) as { ttml?: string | null }
  const lyrics = parseTtml(ttml)
  return lyrics ? { lyrics: { ...lyrics, source: "apple" }, instrumental: false } : null
}
