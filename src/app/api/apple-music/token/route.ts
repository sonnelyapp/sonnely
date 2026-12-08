import { connection } from "next/server"

import { getDeveloperToken } from "@/lib/apple/token"

/**
 * 브라우저의 MusicKit이 쓰는 개발자 토큰.
 * Apple 공식 웹 플레이어처럼 원래 공개되는 값이라 로그인 없이 줘요.
 * 키가 없으면(가입 전) 503 을 돌려줘서 화면이 안내 문구를 보여줘요.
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
