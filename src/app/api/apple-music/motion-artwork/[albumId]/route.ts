import { connection } from "next/server"

import { fetchAmpAlbumVideo } from "@/lib/apple/amp-fetch"

type EditorialVideo = Record<string, { video?: string } | undefined>
type MotionArtwork = { video: string | null }

/** 앨범 커버 영상은 잘 안 바뀌어서 서버 메모리에 하루 동안 기억해요 */
const DAY_MS = 24 * 60 * 60 * 1000
const memory = new Map<string, { value: MotionArtwork; at: number }>()

/**
 * 앨범의 움직이는 커버(정사각형 HLS 영상) 주소를 줘요. 없으면 video: null.
 * 공식 키로는 editorialVideo가 안 와서 웹 플레이어 토큰으로 물어봐요 (amp-fetch.ts).
 */
export async function GET(_request: Request, context: { params: Promise<{ albumId: string }> }) {
  await connection()
  const { albumId } = await context.params
  if (!/^\d+$/.test(albumId)) return Response.json({ error: "잘못된 앨범이에요" }, { status: 400 })

  const hit = memory.get(albumId)
  if (hit && Date.now() - hit.at < DAY_MS) return reply(hit.value)

  try {
    const upstream = await fetchAmpAlbumVideo(albumId)
    if (!upstream.ok) {
      console.error(`[motion-artwork] ${upstream.status} ${albumId}`)
      return Response.json({ video: null }, { status: 502 })
    }
    const json = (await upstream.json()) as { data?: { attributes?: { editorialVideo?: EditorialVideo } }[] }
    const ev = json.data?.[0]?.attributes?.editorialVideo
    const value: MotionArtwork = { video: ev?.motionDetailSquare?.video ?? ev?.motionSquareVideo1x1?.video ?? null }
    memory.set(albumId, { value, at: Date.now() })
    return reply(value)
  } catch (error) {
    console.error(error)
    return Response.json({ video: null }, { status: 502 })
  }
}

function reply(value: MotionArtwork) {
  return Response.json(value, { headers: { "Cache-Control": "public, max-age=86400" } })
}
