import "server-only"

import { PLAYLIST_DESCRIPTION_MAX, PLAYLIST_NAME_MAX } from "./playlist-limits"
import { getWebPlayerDeveloperToken } from "./web-player-token"

const AMP_API = "https://amp-api.music.apple.com"

/** 지울 수 있는 건 보관함의 곡·앨범·플레이리스트 하나씩만이에요 */
const DELETABLE = /^\/v1\/me\/library\/(songs|albums|playlists)\/[\w.-]+$/

export function isDeletableMePath(path: string): boolean {
  return DELETABLE.test(path)
}

/** 고칠 수 있는 건 보관함 플레이리스트 하나의 이름·설명뿐이에요 */
const EDITABLE = /^\/v1\/me\/library\/playlists\/[\w.-]+$/

export function isEditableMePath(path: string): boolean {
  return EDITABLE.test(path)
}

/** 곡 목록을 통째로 바꿀 수 있는 건 보관함 플레이리스트 하나의 tracks 뿐이에요 */
const TRACKS = /^\/v1\/me\/library\/playlists\/[\w.-]+\/tracks$/

export function isPlaylistTracksMePath(path: string): boolean {
  return TRACKS.test(path)
}

const TRACK_TYPES = new Set(["library-songs", "library-music-videos", "songs", "music-videos"])
const TRACK_ID = /^[\w.-]{1,64}$/
/** 한 번에 보낼 수 있는 곡 수. 우리 화면은 1,000곡까지 불러와요 */
const MAX_PLAYLIST_TRACKS = 10_000

/** PUT 으로 보낼 곡 목록 몸통만 골라 새로 만들어요. 이상하면 null. 빈 목록(전부 빼기)도 돼요 */
export function playlistTracksBody(raw: unknown): { data: { id: string; type: string }[] } | null {
  if (!raw || typeof raw !== "object") return null
  const data = (raw as { data?: unknown }).data
  if (!Array.isArray(data) || data.length > MAX_PLAYLIST_TRACKS) return null
  const items: { id: string; type: string }[] = []
  for (const item of data) {
    if (!item || typeof item !== "object") return null
    const { id, type } = item as { id?: unknown; type?: unknown }
    if (typeof id !== "string" || typeof type !== "string" || !TRACK_ID.test(id) || !TRACK_TYPES.has(type)) return null
    items.push({ id, type })
  }
  return { data: items }
}

/** PATCH 로 보낼 수 있는 몸통만 골라 새로 만들어요. 이상하면 null */
export function playlistEditBody(raw: unknown): { attributes: { name: string; description: string } } | null {
  if (!raw || typeof raw !== "object") return null
  const attributes = (raw as { attributes?: unknown }).attributes
  if (!attributes || typeof attributes !== "object") return null
  const { name, description } = attributes as { name?: unknown; description?: unknown }
  if (typeof name !== "string" || typeof description !== "string") return null
  const trimmed = name.trim()
  if (!trimmed || trimmed.length > PLAYLIST_NAME_MAX || description.length > PLAYLIST_DESCRIPTION_MAX) return null
  return { attributes: { name: trimmed, description: description.trim() } }
}

/** /v1/me 아래만 허용해요. 경로 조작은 막아요 */
export function assertMePath(segments: string[]): string {
  if (segments.length === 0) throw new Error("path required")
  if (segments.some((s) => !s || s === "." || s === ".." || s.includes("\\"))) {
    throw new Error("invalid path")
  }
  return `/v1/me/${segments.join("/")}`
}

/**
 * GET으로 프록시할 수 있는 경로. 앱이 실제로 쓰는 보관함·최근·추천만 열어요.
 * (쓰기 DELETE/PATCH/PUT은 각각 따로 검사해요)
 */
const READABLE = [
  /^\/v1\/me\/library\/(songs|albums|playlists|artists|recently-added)$/,
  /^\/v1\/me\/library\/(albums|playlists)\/[\w.-]+$/,
  /^\/v1\/me\/library\/(albums|playlists)\/[\w.-]+\/tracks$/,
  /^\/v1\/me\/recent\/played(\/tracks)?$/,
  /^\/v1\/me\/recommendations$/,
]

export function isReadableMePath(path: string): boolean {
  return READABLE.some((re) => re.test(path))
}

/**
 * Music-User-Token 모양 검사. Cookie/헤더에 넣을 때 주입되지 않게
 * 제어문자·공백·세미콜론은 막고, 길이를 제한해요.
 */
export function isValidMusicUserToken(token: string): boolean {
  return token.length >= 20 && token.length <= 4096 && !/[\x00-\x1f\x7f;\s]/.test(token)
}

/**
 * Apple 웹 플레이어와 같은 호스트·Origin으로 /v1/me 요청을 보내요.
 * musicUserToken은 브라우저 MusicKit 로그인에서 받은 값이에요.
 * 호출부에서 토큰을 저장·로그하지 마세요. 경계 설명: docs/apple-api.md
 */
export async function fetchAmpMe(
  path: string,
  musicUserToken: string,
  searchParams: URLSearchParams,
  method: "GET" | "DELETE" | "PATCH" | "PUT" = "GET",
  body?: unknown
): Promise<Response> {
  const token = await getWebPlayerDeveloperToken()
  const url = new URL(path, AMP_API)
  for (const [key, value] of searchParams) {
    if (key === "musicUserToken") continue
    url.searchParams.append(key, value)
  }
  if (!url.searchParams.has("l")) url.searchParams.set("l", "ko-KR")

  return fetch(url, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      Authorization: `Bearer ${token}`,
      "Music-User-Token": musicUserToken,
      // 웹 플레이어도 쿠키로 같은 값을 보내요
      Cookie: `media-user-token=${musicUserToken}`,
      Origin: "https://music.apple.com",
      Referer: "https://music.apple.com/",
      Accept: "application/json",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
    // 사용자마다 토큰이 달라서 Next 캐시에 넣지 않아요
    cache: "no-store",
  })
}

/**
 * 앨범의 움직이는 커버(editorialVideo)는 공식 MusicKit 키로는 안 와요.
 * 웹 플레이어 토큰으로 카탈로그 앨범을 물어봐요. 로그인 정보는 보내지 않아요.
 */
export async function fetchAmpAlbumVideo(albumId: string): Promise<Response> {
  if (!/^\d+$/.test(albumId)) throw new Error("invalid album id")
  const token = await getWebPlayerDeveloperToken()
  const url = new URL(`/v1/catalog/kr/albums/${albumId}`, AMP_API)
  url.searchParams.set("extend", "editorialVideo")
  url.searchParams.set("fields[albums]", "editorialVideo,name")
  return fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Origin: "https://music.apple.com",
      Referer: "https://music.apple.com/",
      Accept: "application/json",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
    cache: "no-store",
  })
}
