import { connection } from "next/server"

import { getDeveloperToken } from "@/lib/apple/token"

/**
 * 브라우저의 MusicKit이 쓰는 개발자 토큰 (공식 .p8).
 * amp 보관함 프록시는 서버에서 웹 플레이어 토큰을 따로 써요.
 * MusicKit CDN에 AMPWebPlay를 넣으면 isAuthorized만 켜지고 musicUserToken이
 * 비는 경우가 있어서, configure는 공식 키를 유지해요.
 */
export async function GET() {
  await connection()
  const token = getDeveloperToken(Date.now())
  if (!token) {
    return Response.json({ error: "not_configured" }, { status: 503 })
  }
  return Response.json(
    { token },
    // 브라우저에서 1시간 동안 다시 묻지 않아요
    { headers: { "Cache-Control": "private, max-age=3600" } }
  )
}
