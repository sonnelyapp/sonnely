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

function musicUserToken(music: MusicKitInstance): string {
  const token = music.musicUserToken
  if (!token) throw new MeApiError(401, "Apple Music에 연결돼 있지 않아요")
  return token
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
  const res = await fetch(url, {
    headers: { "Music-User-Token": musicUserToken(music) },
    cache: "no-store",
  })
  if (!res.ok) {
    let detail = String(res.status)
    try {
      const body = (await res.json()) as { error?: string }
      if (body.error) detail = body.error
    } catch {
      // ignore
    }
    throw new MeApiError(res.status, detail)
  }
  return (await res.json()) as T
}
