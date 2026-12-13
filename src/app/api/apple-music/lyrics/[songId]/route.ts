import { connection } from "next/server"

import { type AmpLyricsKind, fetchAmpSongLyrics, isValidMusicUserToken } from "@/lib/apple/amp-fetch"
import { clientIp, rateLimitResponse, takeToken } from "@/lib/apple/rate-limit"
import { denyAppleApiAccess } from "@/lib/apple/request-origin"

/** IP당 분당 약 60회 (곡마다 한 번씩만 불러요) */
const LYRICS_LIMIT = { capacity: 60, refillPerSec: 1 }

/** 단어마다 시간이 있는 가사를 먼저, 없으면 줄 단위 가사 */
const KINDS: AmpLyricsKind[] = ["syllable-lyrics", "lyrics"]

const SAFE_HEADERS = {
  "Cache-Control": "private, no-store",
  Pragma: "no-cache",
  "Referrer-Policy": "no-referrer",
} as const

type LyricsResource = { attributes?: { ttml?: string; ttmlLocalizations?: string } }

/**
 * Apple Music 가사 (TTML 글 그대로). 없으면 { ttml: null }.
 * 공식 키로는 가사를 안 줘서 웹 플레이어처럼 amp-api 로 물어봐요 (docs/apple-api.md).
 * Music-User-Token 은 요청 처리 중에만 쓰고 저장·로그하지 않아요.
 */
export async function GET(request: Request, context: { params: Promise<{ songId: string }> }) {
  await connection()
  const denied = denyAppleApiAccess(request)
  if (denied) return denied
  if (!takeToken(`lyrics:${clientIp(request)}`, LYRICS_LIMIT)) return rateLimitResponse()

  const musicUserToken = request.headers.get("Music-User-Token")?.trim()
  if (!musicUserToken) return Response.json({ error: "Music-User-Token이 필요해요" }, { status: 401 })
  if (!isValidMusicUserToken(musicUserToken)) {
    return Response.json({ error: "Music-User-Token이 잘못됐어요" }, { status: 400 })
  }
  const { songId } = await context.params
  if (!/^\d+$/.test(songId)) return Response.json({ error: "잘못된 곡이에요" }, { status: 400 })

  try {
    for (const kind of KINDS) {
      const upstream = await fetchAmpSongLyrics(songId, kind, musicUserToken)
      if (upstream.status === 404) continue
      if (!upstream.ok) {
        // 토큰은 로그에 남기지 않아요
        console.error(`[amp-lyrics] ${kind} ${upstream.status}`)
        return Response.json({ ttml: null }, { status: upstream.status === 401 ? 401 : 502, headers: SAFE_HEADERS })
      }
      const json = (await upstream.json()) as { data?: LyricsResource[] }
      const attrs = json.data?.[0]?.attributes
      const ttml = attrs?.ttml ?? attrs?.ttmlLocalizations ?? null
      if (ttml) return Response.json({ ttml }, { headers: SAFE_HEADERS })
    }
    return Response.json({ ttml: null }, { headers: SAFE_HEADERS })
  } catch (error) {
    console.error("[amp-lyrics] failed", error instanceof Error ? error.name : typeof error)
    return Response.json({ ttml: null }, { status: 502, headers: SAFE_HEADERS })
  }
}
