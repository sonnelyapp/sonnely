import { isAppleAuthError, isTransientAppleError } from "./music-request"
import type { MusicKitInstance } from "./musickit-client"

/** MusicKit MKError와 비슷한 이름으로, useAppleLoader가 auth/server를 가리게 해요 */
export class MeApiError extends Error {
  readonly status: number
  readonly isMKError = true

  constructor(status: number, message?: string) {
    const name =
      status === 401 || status === 403
        ? status === 401
          ? "UNAUTHORIZED_ERROR"
          : "ACCESS_DENIED"
        : status === 404
          ? "NOT_FOUND"
          : status >= 500
            ? "SERVER_ERROR"
            : "REQUEST_ERROR"
    super(message ?? String(status))
    this.name = name
    this.status = status
  }
}

/** authorize() 반환값을 기억해요. 인스턴스 속성이 비는 경우가 있어요 */
let rememberedUserToken: string | null = null

function looksLikeUserToken(value: string): boolean {
  const trimmed = value.trim()
  return trimmed.length > 20 && !trimmed.toLowerCase().includes("authorized")
}

export function rememberMusicUserToken(token: string | null | undefined) {
  if (token && looksLikeUserToken(token)) rememberedUserToken = token.trim()
}

export function clearRememberedMusicUserToken() {
  rememberedUserToken = null
}

/**
 * MusicKit이 준 사용자 토큰.
 * `music.musicUserToken`이 비어 있어도 authorize() 반환값·기억값으로 살려요.
 */
export async function resolveMusicUserToken(music: MusicKitInstance): Promise<string> {
  const fromInstance = music.musicUserToken?.trim()
  if (fromInstance && looksLikeUserToken(fromInstance)) {
    rememberedUserToken = fromInstance
    return fromInstance
  }
  if (rememberedUserToken) return rememberedUserToken

  if (music.isAuthorized) {
    try {
      const result = await music.authorize()
      if (typeof result === "string" && looksLikeUserToken(result)) {
        rememberedUserToken = result.trim()
        return rememberedUserToken
      }
    } catch {
      // authorize 재호출 실패는 아래 401로 처리해요
    }
  }

  throw new MeApiError(401, "Apple Music에 연결돼 있지 않아요")
}

/** 우리 amp 프록시로 보관함 항목 하나를 지워요 (/v1/me/library/songs/i.xxx 처럼) */
export async function deleteMe(music: MusicKitInstance, path: string): Promise<void> {
  const normalized = path.replace(/^\/?v1\/me\/?/, "")
  const userToken = await resolveMusicUserToken(music)
  const res = await fetch(`/api/apple-music/me/${normalized}`, {
    method: "DELETE",
    headers: { "Music-User-Token": userToken },
    cache: "no-store",
  })
  // 이미 없는 것(404)도 지운 걸로 쳐요
  if (!res.ok && res.status !== 404) throw new MeApiError(res.status)
}

/** 우리 amp 프록시로 보관함 항목 하나를 고쳐요 (플레이리스트 이름·설명은 PATCH, 곡 목록은 PUT) */
export async function writeMe(
  music: MusicKitInstance,
  method: "PATCH" | "PUT",
  path: string,
  body: unknown
): Promise<void> {
  const normalized = path.replace(/^\/?v1\/me\/?/, "")
  const userToken = await resolveMusicUserToken(music)
  const res = await fetch(`/api/apple-music/me/${normalized}`, {
    method,
    headers: { "Music-User-Token": userToken, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  })
  if (!res.ok) throw new MeApiError(res.status)
}

/**
 * /v1/me/... 읽기.
 * 1) 공식 MusicKit(브라우저→Apple)을 먼저 써요. 토큰이 우리 서버를 안 거칩니다.
 * 2) 공식 API가 5xx·일시 장애일 때만 amp 프록시로 넘어가요 (토큰이 짧은 요청 동안 서버를 거쳐요).
 * 쓰기(DELETE/PATCH/PUT)는 공식에 없어서 deleteMe / writeMe 만 프록시를 써요.
 */
export async function fetchMeJson<T>(
  music: MusicKitInstance,
  path: string,
  query?: Record<string, string | number>
): Promise<T> {
  const apiPath = path.startsWith("/") ? path : `/${path}`
  try {
    const result = await music.api.music<T>(apiPath, query)
    return result.data
  } catch (error) {
    if (isAppleAuthError(error)) throw error
    if (!isTransientAppleError(error)) throw error
    // 공식 /v1/me 가 500 나는 경우가 있어 amp 로 한 번 더 시도해요
  }

  const normalized = apiPath.replace(/^\/?v1\/me\/?/, "")
  const qs = new URLSearchParams()
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      qs.set(key, String(value))
    }
  }
  const url = `/api/apple-music/me/${normalized}${qs.size ? `?${qs}` : ""}`
  const userToken = await resolveMusicUserToken(music)
  const res = await fetch(url, {
    headers: { "Music-User-Token": userToken },
    cache: "no-store",
  })
  if (!res.ok) {
    let detail = String(res.status)
    try {
      const body = (await res.json()) as { error?: string; errors?: { detail?: string; title?: string }[] }
      if (body.error) detail = body.error
      else if (body.errors?.[0]?.detail) detail = body.errors[0].detail
      else if (body.errors?.[0]?.title) detail = body.errors[0].title
    } catch {
      // ignore
    }
    throw new MeApiError(res.status, detail)
  }
  return (await res.json()) as T
}
