import "server-only"

import {
  assertMePath,
  isDeletableMePath,
  isEditableMePath,
  isPlaylistTracksMePath,
  isReadableMePath,
  isValidMusicUserToken,
  playlistEditBody,
  playlistTracksBody,
} from "./me-path"
import { getWebPlayerDeveloperToken } from "./web-player-token"

export {
  assertMePath,
  isDeletableMePath,
  isEditableMePath,
  isPlaylistTracksMePath,
  isReadableMePath,
  isValidMusicUserToken,
  playlistEditBody,
  playlistTracksBody,
}

const AMP_API = "https://amp-api.music.apple.com"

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
