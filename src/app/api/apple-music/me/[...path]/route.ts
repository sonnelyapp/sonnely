import { connection } from "next/server"

import {
  assertMePath,
  fetchAmpMe,
  isDeletableMePath,
  isEditableMePath,
  isPlaylistTracksMePath,
  isReadableMePath,
  isValidMusicUserToken,
  playlistEditBody,
  playlistTracksBody,
} from "@/lib/apple/amp-fetch"
import { clientIp, rateLimitResponse, takeToken } from "@/lib/apple/rate-limit"
import { forbiddenOriginResponse, isAllowedAppRequest } from "@/lib/apple/request-origin"

type Context = { params: Promise<{ path: string[] }> }

/** IP당 분당 약 120회 */
const ME_LIMIT = { capacity: 120, refillPerSec: 2 }

/**
 * 브라우저 → 우리 서버 → amp-api.music.apple.com/v1/me/...
 * MusicKit 공식 키로 보관함이 500일 때, 웹 플레이어 토큰으로 읽어요 (Cider와 같은 길).
 * Music-User-Token 헤더는 MusicKit authorize() 뒤 브라우저가 넣어요.
 */
export async function GET(request: Request, context: Context) {
  return proxy(request, context, "GET")
}

/**
 * 보관함에서 곡·앨범·플레이리스트 지우기. 공식 Apple Music API 에는 없어서
 * 웹 플레이어(music.apple.com)처럼 amp-api 로 보내요. 브라우저에서 바로 보내면 CORS 로 막혀요.
 */
export async function DELETE(request: Request, context: Context) {
  return proxy(request, context, "DELETE")
}

/** 내 플레이리스트 이름·설명 바꾸기. 이것도 공식 API 에는 없어서 웹 플레이어처럼 amp-api 로 보내요 */
export async function PATCH(request: Request, context: Context) {
  return proxy(request, context, "PATCH")
}

/** 내 플레이리스트 곡 목록을 통째로 바꾸기 (곡 빼기·순서 바꾸기). 웹 플레이어처럼 amp-api 로 보내요 */
export async function PUT(request: Request, context: Context) {
  return proxy(request, context, "PUT")
}

async function proxy(request: Request, context: Context, method: "GET" | "DELETE" | "PATCH" | "PUT") {
  await connection()
  if (!isAllowedAppRequest(request)) return forbiddenOriginResponse()
  if (!takeToken(`me:${clientIp(request)}`, ME_LIMIT)) return rateLimitResponse()

  const musicUserToken = request.headers.get("Music-User-Token")?.trim()
  if (!musicUserToken) {
    return Response.json({ error: "Music-User-Token이 필요해요" }, { status: 401 })
  }
  if (!isValidMusicUserToken(musicUserToken)) {
    return Response.json({ error: "Music-User-Token이 잘못됐어요" }, { status: 400 })
  }

  let path: string
  try {
    path = assertMePath((await context.params).path)
  } catch {
    return Response.json({ error: "잘못된 경로예요" }, { status: 400 })
  }
  if (method === "GET" && !isReadableMePath(path)) {
    return Response.json({ error: "읽을 수 없는 경로예요" }, { status: 400 })
  }
  if (method === "DELETE" && !isDeletableMePath(path)) {
    return Response.json({ error: "지울 수 없는 경로예요" }, { status: 400 })
  }
  let patch: unknown
  if (method === "PATCH") {
    if (!isEditableMePath(path)) return Response.json({ error: "고칠 수 없는 경로예요" }, { status: 400 })
    patch = playlistEditBody(await request.json().catch(() => null))
    if (!patch) return Response.json({ error: "이름·설명이 잘못됐어요" }, { status: 400 })
  }
  if (method === "PUT") {
    if (!isPlaylistTracksMePath(path)) return Response.json({ error: "바꿀 수 없는 경로예요" }, { status: 400 })
    patch = playlistTracksBody(await request.json().catch(() => null))
    if (!patch) return Response.json({ error: "곡 목록이 잘못됐어요" }, { status: 400 })
  }

  try {
    const upstream = await fetchAmpMe(path, musicUserToken, new URL(request.url).searchParams, method, patch)
    if (upstream.status === 204) return new Response(null, { status: 204 })
    const body = await upstream.text()
    if (!upstream.ok) {
      // 보관함 PII가 섞일 수 있어서 응답 body는 로그에 안 남겨요
      console.error(`[amp-me] ${method} ${upstream.status} ${path}`)
    }
    return new Response(body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("Content-Type") ?? "application/json",
        "Cache-Control": "private, no-store",
      },
    })
  } catch (error) {
    // Music-User-Token 이 메시지에 섞일 수 있어서 문자열 전체는 안 남겨요
    console.error("[amp-me] proxy failed", error instanceof Error ? error.name : typeof error)
    return Response.json({ error: "Apple Music 보관함을 프록시하지 못했어요" }, { status: 502 })
  }
}
