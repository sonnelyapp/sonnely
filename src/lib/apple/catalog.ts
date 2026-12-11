import "server-only"

import { cacheLife } from "next/cache"
import { connection } from "next/server"

import { STOREFRONT } from "./storefront"
import { getDeveloperToken, isAppleMusicConfigured } from "./token"
import type {
  AmAlbum,
  AmArtist,
  AmChartsResponse,
  AmList,
  AmPlaylist,
  AmSearchResponse,
  AmSong,
  AmStation,
  AmStationGenre,
} from "./types"

/**
 * Apple Music 카탈로그(로그인 없이 볼 수 있는 곡·앨범·차트)를 서버에서 불러와요.
 * 같은 요청은 몇 시간 동안 다시 부르지 않아요.
 */

const API = "https://api.music.apple.com"

class NotFoundError extends Error {}

/**
 * 카탈로그 next 링크는 상대·절대 둘 다 올 수 있어요.
 * api.music.apple.com 이 아니면 개발자 Bearer를 다른 호스트로 보내지 않아요.
 */
function catalogRequestPath(pathOrUrl: string): string | null {
  try {
    const url = new URL(pathOrUrl, API)
    if (url.origin !== API) return null
    return `${url.pathname}${url.search}`
  } catch {
    return null
  }
}

async function fetchApple<T>(path: string): Promise<T> {
  const token = getDeveloperToken(Date.now())
  if (!token) throw new Error("Apple Music 키가 없어요")
  const safePath = catalogRequestPath(path)
  if (!safePath) throw new Error(`Apple Music API 호스트가 아니에요: ${path}`)
  const url = new URL(safePath, API)
  if (!url.searchParams.has("l")) url.searchParams.set("l", "ko-KR")
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (res.status === 404) throw new NotFoundError(safePath)
  if (!res.ok) throw new Error(`Apple Music API ${res.status}: ${safePath}`)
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

/** 곡에 아티스트 아이디만 붙여 받아요. include=artists는 차트·검색에서 무시돼요 */
const SONG_ARTIST_RELATE = "relate[songs]=artists"

export async function getCharts(limit: number) {
  return safeGet<AmChartsResponse>(
    catalog(`/charts?types=songs,albums,playlists&limit=${limit}&${SONG_ARTIST_RELATE}`)
  )
}

export async function getSongChart(limit: number) {
  return safeGet<AmChartsResponse>(
    catalog(`/charts?types=songs&limit=${limit}&${SONG_ARTIST_RELATE}`)
  )
}

/** Apple Music 에디터가 매주 고르는 신곡 플레이리스트 (오늘의 신곡, 최신곡: K-Pop·팝·OST, 새로운 핫 트랙) */
const NEW_MUSIC_PLAYLISTS = [
  "pl.2b0e6e332fdf4b7a91164da3162127b5",
  "pl.a784f95d4f504d579647523ff95433be",
  "pl.16ef2c958d6e4b20ac75d783cb787053",
  "pl.f19f6b5be8474fe789e36a6242f6113e",
  "pl.51a3d279b72b41f3a843bb41336de03b",
]

const NEW_RELEASE_DAYS = 30

/** 오늘에서 days일 전 날짜(YYYY-MM-DD). 몇 시간에 한 번만 다시 계산해요 */
async function dateDaysAgo(days: number) {
  "use cache"
  cacheLife("hours")
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
}

/**
 * 신곡 화면: 에디터 신곡 플레이리스트 + 인기 차트 100 안에서 최근 30일 안에 나온 곡·앨범.
 * Apple의 '신규' 화면 데이터(editorial)는 외부 앱에 열려 있지 않아서 이렇게 모아요.
 */
export async function getNewReleases() {
  const [charts, playlists, since] = await Promise.all([
    safeGet<AmChartsResponse>(catalog(`/charts?types=songs,albums&limit=100&${SONG_ARTIST_RELATE}`)),
    safeGet<AmList<AmPlaylist>>(catalog(`/playlists?ids=${NEW_MUSIC_PLAYLISTS.join(",")}`)),
    dateDaysAgo(NEW_RELEASE_DAYS),
  ])
  if (!charts.data) return { data: null, failed: charts.failed }

  const isNew = (item: AmSong | AmAlbum) => (item.attributes?.releaseDate ?? "") >= since
  const songs = (charts.data.results.songs?.[0]?.data ?? []).filter(isNew)
  const albums = (charts.data.results.albums?.[0]?.data ?? [])
    .filter(isNew)
    .sort((a, b) => (b.attributes?.releaseDate ?? "").localeCompare(a.attributes?.releaseDate ?? ""))

  return { data: { songs, albums, playlists: playlists.data?.data ?? [] }, failed: false }
}

/** 한국 음악 스테이션 (K-Pop, K-Pop 명곡, 한국 드라마 OST) */
const KOREAN_STATIONS = ["ra.992731732", "ra.1579092934", "ra.1231273095"]

/** 카탈로그 수록곡·뷰·관계 목록은 100개씩 와요. 앞쪽만 이어서 받아요 */
const REL_PAGES = 10

async function followRelPages<T>(first: { data: T[]; next?: string }, maxPages = REL_PAGES): Promise<T[]> {
  const all: T[] = [...first.data]
  let next = first.next
  for (let page = 1; next && page < maxPages; page++) {
    // next가 절대 URL이어도 api.music.apple.com 만 따라가요 (fetchApple 안에서 검사)
    if (!catalogRequestPath(next)) break
    const more = await safeGet<AmList<T>>(next)
    if (!more.data) break
    all.push(...more.data.data)
    next = more.data.next
  }
  return all
}

/** 라디오 화면: 생방송 + 한국 음악 + 장르별 스테이션. 장르는 한 번에 스테이션까지 붙여 받아요 */
export async function getRadio() {
  const [live, korean, genres] = await Promise.all([
    safeGet<AmList<AmStation>>(catalog(`/stations?filter[featured]=apple-music-live-radio`)),
    safeGet<AmList<AmStation>>(catalog(`/stations?ids=${KOREAN_STATIONS.join(",")}`)),
    safeGet<AmList<AmStationGenre>>(catalog(`/station-genres?include=stations&limit=50`)),
  ])
  if (!genres.data) return { data: null, failed: genres.failed }
  const genresWithStations = await Promise.all(
    genres.data.data.map(async (genre) => {
      const stations = genre.relationships?.stations
      if (!stations?.next) return genre
      const all = await followRelPages(stations, 3)
      return { ...genre, relationships: { stations: { data: all } } } satisfies AmStationGenre
    })
  )
  return {
    data: {
      live: live.data?.data ?? [],
      korean: korean.data?.data ?? [],
      genres: genresWithStations,
    },
    failed: false,
  }
}

export async function searchCatalog(term: string) {
  const q = new URLSearchParams({
    term,
    types: "songs,albums,artists,playlists",
    limit: "20",
    "relate[songs]": "artists",
  })
  return safeGet<AmSearchResponse>(catalog(`/search?${q}`))
}

export async function getAlbum(id: string) {
  const res = await safeGet<AmList<AmAlbum>>(
    catalog(`/albums/${encodeURIComponent(id)}?include=tracks`)
  )
  const album = res.data?.data[0] ?? null
  const tracks = album?.relationships?.tracks
  if (!album || !tracks) return { ...res, data: album }
  const all = await followRelPages(tracks)
  return {
    ...res,
    data: {
      ...album,
      relationships: { ...album.relationships, tracks: { data: all } },
    } satisfies AmAlbum,
  }
}

export async function getPlaylist(id: string) {
  const res = await safeGet<AmList<AmPlaylist>>(catalog(`/playlists/${encodeURIComponent(id)}`))
  const playlist = res.data?.data[0] ?? null
  const tracks = playlist?.relationships?.tracks
  if (!playlist || !tracks) return { ...res, data: playlist }
  const all = await followRelPages(tracks)
  return {
    ...res,
    data: { ...playlist, relationships: { tracks: { data: all } } } satisfies AmPlaylist,
  }
}

export async function getArtist(id: string) {
  const res = await safeGet<AmList<AmArtist>>(
    catalog(`/artists/${encodeURIComponent(id)}?views=top-songs,latest-release,full-albums,singles`)
  )
  const artist = res.data?.data[0] ?? null
  if (!artist?.views) return { ...res, data: artist }
  const views = artist.views
  const [topSongs, fullAlbums, singles] = await Promise.all([
    views["top-songs"] ? followRelPages(views["top-songs"], 3) : Promise.resolve(undefined),
    views["full-albums"] ? followRelPages(views["full-albums"], 5) : Promise.resolve(undefined),
    views.singles ? followRelPages(views.singles, 5) : Promise.resolve(undefined),
  ])
  return {
    ...res,
    data: {
      ...artist,
      views: {
        ...views,
        ...(topSongs ? { "top-songs": { data: topSongs } } : null),
        ...(fullAlbums ? { "full-albums": { data: fullAlbums } } : null),
        ...(singles ? { singles: { data: singles } } : null),
      },
    } satisfies AmArtist,
  }
}
