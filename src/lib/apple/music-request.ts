import { fetchMeJson } from "./me-client"
import type { MusicKitInstance } from "./musickit-client"

function errorName(error: unknown): string {
  if (error && typeof error === "object" && "name" in error) return String((error as { name: unknown }).name)
  return ""
}

function errorText(error: unknown): string {
  if (error instanceof Error) return `${error.name} ${error.message}`
  return String(error)
}

/** Apple 쪽 일시 장애. 잠깐 기다렸다 다시 부르면 될 때가 있어요 */
export function isTransientAppleError(error: unknown): boolean {
  const name = errorName(error)
  if (name === "SERVER_ERROR" || name === "SERVICE_UNAVAILABLE" || name === "NETWORK_ERROR") return true
  return /\b(500|502|503|504)\b/.test(errorText(error))
}

/** 사용자 토큰이 없거나 만료·거부된 경우 */
export function isAppleAuthError(error: unknown): boolean {
  const name = errorName(error)
  // 우리 서버 검사가 막은 403 은 Apple 로그인과 상관없어요 (me-client PROXY_FORBIDDEN)
  if (name === "PROXY_FORBIDDEN") return false
  if (
    name === "ACCESS_DENIED" ||
    name === "UNAUTHORIZED_ERROR" ||
    name === "AUTHORIZATION_ERROR" ||
    name === "TOKEN_EXPIRED"
  ) {
    return true
  }
  return /\b(401|403)\b/.test(errorText(error))
}

/** 빈 플레이리스트 tracks 처럼 Apple 이 없는 목록에 404를 줄 때 */
export function isAppleNotFoundError(error: unknown): boolean {
  if (error && typeof error === "object" && "status" in error && (error as { status: unknown }).status === 404) {
    return true
  }
  if (errorName(error) === "NOT_FOUND") return true
  return /\b404\b/.test(errorText(error))
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

/** Apple 일시 오류면 최대 3번까지 다시 시도해요 */
export async function withAppleRetry<T>(run: () => Promise<T>): Promise<T> {
  let last: unknown
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await run()
    } catch (error) {
      last = error
      if (isAppleAuthError(error) || !isTransientAppleError(error) || attempt === 2) throw error
      await wait(400 * 2 ** attempt)
    }
  }
  throw last
}

/**
 * 연결은 됐는데 보관함 API가 안 되는 깨진 토큰인지 확인해요.
 * auth → 다시 로그인 필요, server → Apple 일시 장애일 수 있음
 */
export async function probeLibraryAccess(music: MusicKitInstance): Promise<"ok" | "auth" | "server"> {
  try {
    // fetchMeJson: 공식 우선, 500이면 amp 프록시
    await withAppleRetry(() => fetchMeJson(music, "/v1/me/library/songs", { limit: 1 }))
    return "ok"
  } catch (error) {
    if (isAppleAuthError(error)) return "auth"
    return "server"
  }
}
