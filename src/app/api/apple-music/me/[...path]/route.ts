import { connection } from "next/server"

import { assertMePath, fetchAmpMe } from "@/lib/apple/amp-fetch"

/**
 * 브라우저 → 우리 서버 → amp-api.music.apple.com/v1/me/...
 * MusicKit 공식 키로 보관함이 500일 때, 웹 플레이어 토큰으로 읽어요 (Cider와 같은 길).
 * Music-User-Token 헤더는 MusicKit authorize() 뒤 브라우저가 넣어요.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  await connection()
  const musicUserToken = request.headers.get("Music-User-Token")?.trim()
  if (!musicUserToken) {
    return Response.json({ error: "Music-User-Token이 필요해요" }, { status: 401 })
  }

  let path: string
  try {
    path = assertMePath((await context.params).path)
  } catch {
    return Response.json({ error: "잘못된 경로예요" }, { status: 400 })
  }

  try {
    const upstream = await fetchAmpMe(path, musicUserToken, new URL(request.url).searchParams)
    const body = await upstream.text()
    if (!upstream.ok) {
      console.error(
        `[amp-me] ${upstream.status} ${path}?${new URL(request.url).searchParams}`,
        body.slice(0, 500)
      )
    }
    return new Response(body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("Content-Type") ?? "application/json",
        "Cache-Control": "private, no-store",
      },
    })
  } catch (error) {
    console.error(error)
    return Response.json({ error: "Apple Music 보관함을 프록시하지 못했어요" }, { status: 502 })
  }
}
