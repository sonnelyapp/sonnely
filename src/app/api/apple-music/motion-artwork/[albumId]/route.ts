import { connection } from "next/server"

import { fetchAmpAlbumVideo } from "@/lib/apple/amp-fetch"
import { clientIp, rateLimitResponse, takeToken } from "@/lib/apple/rate-limit"
import { forbiddenOriginResponse, isAllowedAppRequest } from "@/lib/apple/request-origin"

type EditorialVideo = Record<string, { video?: string } | undefined>
type MotionArtwork = { video: string | null }

/** 앨범 커버 영상은 잘 안 바뀌어서 서버 메모리에 하루 동안 기억해요 */
const DAY_MS = 24 * 60 * 60 * 1000
/** 서로 다른 앨범이 너무 많이 쌓이지 않게 상한을 둬요 */
const MAX_CACHE = 500
const memory = new Map<string, { value: MotionArtwork; at: number }>()

/** IP당 분당 약 60회 */
const MOTION_LIMIT = { capacity: 60, refillPerSec: 1 }

/**
 * 앨범의 움직이는 커버(정사각형 HLS 영상) 주소를 줘요. 없으면 video: null.
 * 공식 키로는 editorialVideo가 안 와서 웹 플레이어 토큰으로 물어봐요 (amp-fetch.ts).
 */
export async function GET(request: Request, context: { params: Promise<{ albumId: string }> }) {
  await connection()
  if (!isAllowedAppRequest(request)) return forbiddenOriginResponse()
  if (!takeToken(`motion:${clientIp(request)}`, MOTION_LIMIT)) return rateLimitResponse()

  const { albumId } = await context.params
  if (!/^\d+$/.test(albumId)) return Response.json({ error: "잘못된 앨범이에요" }, { status: 400 })

  const hit = getCached(albumId)
  if (hit) return reply(hit)

  try {
    const upstream = await fetchAmpAlbumVideo(albumId)
    if (!upstream.ok) {
      console.error(`[motion-artwork] ${upstream.status} ${albumId}`)
      return Response.json({ video: null }, { status: 502 })
    }
    const json = (await upstream.json()) as { data?: { attributes?: { editorialVideo?: EditorialVideo } }[] }
    const ev = json.data?.[0]?.attributes?.editorialVideo
    const value: MotionArtwork = { video: ev?.motionDetailSquare?.video ?? ev?.motionSquareVideo1x1?.video ?? null }
    setCached(albumId, value)
    return reply(value)
  } catch (error) {
    console.error("[motion-artwork] failed", error instanceof Error ? error.name : typeof error)
    return Response.json({ video: null }, { status: 502 })
  }
}

function getCached(albumId: string): MotionArtwork | null {
  const hit = memory.get(albumId)
  if (!hit) return null
  if (Date.now() - hit.at >= DAY_MS) {
    memory.delete(albumId)
    return null
  }
  // LRU: 최근 쓴 키를 맨 뒤로
  memory.delete(albumId)
  memory.set(albumId, hit)
  return hit.value
}

function setCached(albumId: string, value: MotionArtwork) {
  if (memory.has(albumId)) memory.delete(albumId)
  memory.set(albumId, { value, at: Date.now() })
  while (memory.size > MAX_CACHE) {
    const oldest = memory.keys().next().value
    if (oldest === undefined) break
    memory.delete(oldest)
  }
}

function reply(value: MotionArtwork) {
  return Response.json(value, { headers: { "Cache-Control": "public, max-age=86400" } })
}
