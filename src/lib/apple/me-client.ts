import { GUARD_HEADER } from "./guard-header"
import { isAppleAuthError, isTransientAppleError } from "./music-request"
import type { MusicKitInstance } from "./musickit-client"

/**
 * 우리 서버 검사(Origin·데스크톱 세션)가 막은 403 의 이름.
 * Apple 로그인 문제가 아니라서 isAppleAuthError 가 false 를 줘요 (서버 쪽 문제로 쳐요)
 */
export const PROXY_FORBIDDEN = "PROXY_FORBIDDEN"

const DELETE_RETRY_LIMIT = 3
const DELETE_RETRY_DELAY_MS = 1_000

export function shouldRetryDelete(status: number, retryCount: number) {
  return status === 429 && retryCount < DELETE_RETRY_LIMIT
}

/** 상태 코드로 MKError 와 비슷한 이름을 정해요. guarded = 우리 검사가 막은 403 */
export function meErrorName(status: number, guarded = false): string {
  if (status === 403 && guarded) return PROXY_FORBIDDEN
  if (status === 401) return "UNAUTHORIZED_ERROR"
  if (status === 403) return "ACCESS_DENIED"
  if (status === 404) return "NOT_FOUND"
  if (status >= 500) return "SERVER_ERROR"
  return "REQUEST_ERROR"
}

/** MusicKit MKError와 비슷한 이름으로, useAppleLoader가 auth/server를 가리게 해요 */
export class MeApiError extends Error {
  readonly status: number
  readonly isMKError = true
  /** 우리 서버 검사가 막은 403 (Apple 로그인 문제 아님) */
  readonly guarded: boolean

  constructor(status: number, message?: string, guarded = false) {
    super(message ?? String(status))
    this.name = meErrorName(status, guarded)
    this.status = status
    this.guarded = status === 403 && guarded
  }

  /** 우리 amp 프록시 응답에서 만들어요. 검사 403 이면 표시 헤더가 붙어 있어요 */
  static fromResponse(res: Response, message?: string): MeApiError {
    return new MeApiError(res.status, message, res.headers.get(GUARD_HEADER) === "1")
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

function meProxyPath(path: string) {
  return path.replace(/^\/?v1\/me\/?/, "")
}

/** 사용자 토큰을 잠깐 실어 우리 amp 프록시로 보내요. 저장·로그하지 않아요 */
async function fetchMeProxy(music: MusicKitInstance, path: string, init: RequestInit = {}): Promise<Response> {
  const userToken = await resolveMusicUserToken(music)
  const headers = new Headers(init.headers)
  headers.set("Music-User-Token", userToken)
  return fetch(`/api/apple-music/me/${meProxyPath(path)}`, {
    ...init,
    headers,
    cache: "no-store",
  })
}

/** 우리 amp 프록시로 보관함 항목 하나를 지워요 (/v1/me/library/songs/i.xxx 처럼) */
export async function deleteMe(music: MusicKitInstance, path: string): Promise<void> {
  for (let retryCount = 0; ; retryCount++) {
    const res = await fetchMeProxy(music, path, { method: "DELETE" })
    // 이미 없는 것(404)도 지운 걸로 쳐요
    if (res.ok || res.status === 404) return
    if (!shouldRetryDelete(res.status, retryCount)) throw MeApiError.fromResponse(res)
    await new Promise((resolve) => setTimeout(resolve, DELETE_RETRY_DELAY_MS))
  }
}

/** 우리 amp 프록시로 보관함 항목 하나를 고쳐요 (플레이리스트 이름·설명은 PATCH, 곡 목록은 PUT) */
export async function writeMe(
  music: MusicKitInstance,
  method: "PATCH" | "PUT",
  path: string,
  body: unknown
): Promise<void> {
  const res = await fetchMeProxy(music, path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw MeApiError.fromResponse(res)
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

  const qs = new URLSearchParams()
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      qs.set(key, String(value))
    }
  }
  const res = await fetchMeProxy(music, `${meProxyPath(apiPath)}${qs.size ? `?${qs}` : ""}`)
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
    throw MeApiError.fromResponse(res, detail)
  }
  return (await res.json()) as T
}
