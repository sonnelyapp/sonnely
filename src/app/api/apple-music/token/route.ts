import { connection } from "next/server"

import { clientIp, rateLimitResponse, takeToken } from "@/lib/apple/rate-limit"
import { denyAppleApiAccess } from "@/lib/apple/request-origin"
import { getDeveloperTokenInfo } from "@/lib/apple/token"

/** IP당 분당 약 30회 (용량 30, 초당 0.5 보충) */
const TOKEN_LIMIT = { capacity: 30, refillPerSec: 0.5 }

/**
 * 브라우저의 MusicKit이 쓰는 개발자 토큰 (공식 .p8).
 * amp 보관함 프록시는 서버에서 웹 플레이어 토큰을 따로 써요.
 * MusicKit CDN에 AMPWebPlay를 넣으면 isAuthorized만 켜지고 musicUserToken이
 * 비는 경우가 있어서, configure는 공식 키를 유지해요.
 */
export async function GET(request: Request) {
  await connection()
  const denied = denyAppleApiAccess(request)
  if (denied) return denied
  if (!takeToken(`token:${clientIp(request)}`, TOKEN_LIMIT)) return rateLimitResponse()
  const now = Date.now()
  const info = getDeveloperTokenInfo(now)
  if (!info) {
    return Response.json({ error: "not_configured" }, { status: 503 })
  }
  return Response.json(
    {
      token: info.token,
      /** 만료 시각 (ms) */
      expiresAt: info.exp * 1000,
      /** 남은 초. 브라우저 시계가 틀려도 이걸로 새로 받을 때를 정해요 */
      expiresIn: Math.max(0, info.exp - Math.floor(now / 1000)),
    },
    // 서버는 30분 남을 때까지 같은 토큰을 주니, 브라우저가 저장해 두면 만료된 토큰을 받을 수 있어요
    { headers: { "Cache-Control": "no-store" } }
  )
}
