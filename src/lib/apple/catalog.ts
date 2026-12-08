import "server-only"

import { cacheLife } from "next/cache"
import { connection } from "next/server"

import { getDeveloperToken, isAppleMusicConfigured } from "./token"
import type {
  AmAlbum,
  AmArtist,
  AmChartsResponse,
  AmList,
  AmPlaylist,
  AmSearchResponse,
  AmSong,
} from "./types"

/**
 * Apple Music 카탈로그(로그인 없이 볼 수 있는 곡·앨범·차트)를 서버에서 불러와요.
 * 같은 요청은 몇 시간 동안 다시 부르지 않아요.
 */

const API = "https://api.music.apple.com"
/** 한국 스토어. 곡·차트·가격이 나라마다 달라요 */
export const STOREFRONT = "kr"

class NotFoundError extends Error {}

async function fetchApple<T>(path: string): Promise<T> {
  const token = getDeveloperToken(Date.now())
  if (!token) throw new Error("Apple Music 키가 없어요")
  const url = new URL(path, API)
  if (!url.searchParams.has("l")) url.searchParams.set("l", "ko-KR")
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (res.status === 404) throw new NotFoundError(path)
  if (!res.ok) throw new Error(`Apple Music API ${res.status}: ${path}`)
  return (await res.json()) as T
}

/** 없는 아이디면 null. 그 밖의 오류는 캐시하지 않고 던져요 (다음 요청에서 다시 시도) */
async function cachedGet<T>(path: string): Promise<T | null> {
  "use cache"
  cacheLife("hours")
  try {
    return await fetchApple<T>(path)
  } catch (error) {
    if (error instanceof NotFoundError) return null
    throw error
  }
}

/** 키가 없거나(가입 전) 불러오지 못하면 null. 화면은 안내 문구를 보여줘요 */
async function safeGet<T>(path: string): Promise<{ data: T | null; failed: boolean }> {
  if (!isAppleMusicConfigured) return { data: null, failed: true }
  try {
    return { data: await cachedGet<T>(path), failed: false }
  } catch (error) {
    // 빌드 중에 실패한 결과가 정적 페이지로 굳지 않게, 실패하면 요청 때 다시 불러와요
    await connection()
    console.error(error)
    return { data: null, failed: true }
  }
}

const catalog = (path: string) => `/v1/catalog/${STOREFRONT}${path}`

export async function getCharts(limit: number) {
  return safeGet<AmChartsResponse>(
    catalog(`/charts?types=songs,albums,playlists&limit=${limit}`)
  )
}

export async function getSongChart(limit: number) {
  return safeGet<AmChartsResponse>(catalog(`/charts?types=songs&limit=${limit}`))
}

export async function searchCatalog(term: string) {
  const q = new URLSearchParams({
    term,
    types: "songs,albums,artists,playlists",
    limit: "20",
  })
  return safeGet<AmSearchResponse>(catalog(`/search?${q}`))
}

export async function getAlbum(id: string) {
  const res = await safeGet<AmList<AmAlbum>>(catalog(`/albums/${encodeURIComponent(id)}`))
  return { ...res, data: res.data?.data[0] ?? null }
}

/** 플레이리스트 곡은 100곡씩 나눠 와요. 너무 길면 앞 300곡까지만 */
const PLAYLIST_PAGES = 3

export async function getPlaylist(id: string) {
  const res = await safeGet<AmList<AmPlaylist>>(catalog(`/playlists/${encodeURIComponent(id)}`))
  const playlist = res.data?.data[0] ?? null
  const tracks = playlist?.relationships?.tracks
  if (!playlist || !tracks) return { ...res, data: playlist }

  const all: AmSong[] = [...tracks.data]
  let next = tracks.next
  for (let page = 1; next && page < PLAYLIST_PAGES; page++) {
    const more = await safeGet<AmList<AmSong>>(next)
    if (!more.data) break
    all.push(...more.data.data)
    next = more.data.next
  }
  return {
    ...res,
    data: { ...playlist, relationships: { tracks: { data: all } } } satisfies AmPlaylist,
  }
}

export async function getArtist(id: string) {
  const res = await safeGet<AmList<AmArtist>>(
    catalog(`/artists/${encodeURIComponent(id)}?views=top-songs,latest-release,full-albums,singles`)
  )
  return { ...res, data: res.data?.data[0] ?? null }
}
