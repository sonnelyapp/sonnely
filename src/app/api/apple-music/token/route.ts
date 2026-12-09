import { connection } from "next/server"

import { getDeveloperToken } from "@/lib/apple/token"
import { getWebPlayerDeveloperToken } from "@/lib/apple/web-player-token"

/**
 * 브라우저 MusicKit이 쓰는 개발자 토큰.
 * Cider처럼 music.apple.com 웹 플레이어 토큰(AMPWebPlay)을 우선해요.
 * 공식 .p8 키로 authorize 한 Music-User-Token은 amp-api 보관함 읽기와 안 맞아서 500이 나요.
 * 웹 토큰 스크랩이 실패하면 공식 키로 넘어가요.
 */
export async function GET() {
  await connection()
  try {
    const token = await getWebPlayerDeveloperToken()
    return Response.json(
      { token },
      // 웹 토큰도 만료가 있으니 짧게만 캐시해요
      { headers: { "Cache-Control": "private, max-age=300" } }
    )
  } catch (error) {
    console.error("[apple-music/token] 웹 플레이어 토큰 실패, 공식 키로 대체", error)
  }

  const token = getDeveloperToken(Date.now())
  if (!token) {
    return Response.json({ error: "not_configured" }, { status: 503 })
  }
  return Response.json(
    { token },
    { headers: { "Cache-Control": "private, max-age=3600" } }
  )
}
