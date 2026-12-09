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

/** /v1/me/... 경로를 우리 amp 프록시로 불러와요 */
export async function fetchMeJson<T>(
  music: MusicKitInstance,
  path: string,
  query?: Record<string, string | number>
): Promise<T> {
  const normalized = path.replace(/^\/?v1\/me\/?/, "")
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
