/**
 * 내 Apple Music 보관함에 담고, 좋아요를 누르고, 플레이리스트를 만드는 요청.
 * 모두 Apple ID를 연결한 MusicKit으로 브라우저에서 불러요.
 * https://developer.apple.com/documentation/applemusicapi/managing-a-user-s-library
 */

import type { Track } from "@/lib/types"
import { songToTrack } from "./convert"
import { deleteMe, fetchMeJson, writeMe } from "./me-client"
import { isAppleNotFoundError } from "./music-request"
import type { MusicKitInstance } from "./musickit-client"
import { STOREFRONT } from "./storefront"
import type { AmList, AmPlaylist, AmSong } from "./types"

/** 보관함에 담을 수 있는 카탈로그 항목 */
type LibraryKind = "songs" | "albums" | "playlists"

type SongRef = { id: string; type: "songs" | "library-songs" }

const LIBRARY_TRACK_PAGE_LIMIT = 10_000

export function shouldRejectIncompleteTrackList(itemCount: number, hasNextPage: boolean) {
  return itemCount >= LIBRARY_TRACK_PAGE_LIMIT && hasNextPage
}

/** 보관함에만 있는 곡(카탈로그에 없음)은 보관함 아이디로 다뤄요 */
function songRef(track: Track): SongRef {
  return track.libraryId && track.id === track.libraryId
    ? { id: track.id, type: "library-songs" }
    : { id: track.id, type: "songs" }
}

function send(music: MusicKitInstance, path: string, method: string, body?: unknown) {
  return music.api.music(path, undefined, {
    fetchOptions: { method, body: body === undefined ? undefined : JSON.stringify(body) },
  })
}

/**
 * 이번에 담은 항목들. 담고 나서 몇 초 동안은 Apple이 "보관함에 없음"이라고 답해서,
 * 그 사이 메뉴를 다시 열어도 "보관함에 있음"으로 보이게 기억해 둬요 (새로고침하면 비워져요)
 */
const justAdded = new Set<string>()
/** 이번에 지운 항목들. 지우고 나서도 Apple 카탈로그는 한동안 "보관함에 있음"이라고 답해요 (2026-12-10 확인) */
const justRemoved = new Set<string>()
/** 이번에 지운 보관함 앨범·플레이리스트 아이디 (l.xxx, p.xxx). 보관함 목록·왼쪽 메뉴에서 바로 숨겨요 */
const removedLibraryIds = new Set<string>()

/** 계정 전환·연결 해제 때 담기/삭제 임시 기억을 비워요 */
export function clearLibrarySessionHints() {
  justAdded.clear()
  justRemoved.clear()
  removedLibraryIds.clear()
}

export async function addToLibrary(music: MusicKitInstance, kind: LibraryKind, id: string) {
  await send(music, `/v1/me/library?ids[${kind}]=${encodeURIComponent(id)}`, "POST")
  justAdded.add(`${kind}:${id}`)
  justRemoved.delete(`${kind}:${id}`)
}

/** 카탈로그 항목의 보관함 아이디 (i.xxx, p.xxx 같은). 보관함에 없으면 null */
async function libraryIdOf(music: MusicKitInstance, kind: LibraryKind, id: string) {
  const { data } = await music.api.music<AmList<{ relationships?: { library?: { data: { id: string }[] } } }>>(
    `/v1/catalog/${STOREFRONT}/${kind}`,
    { ids: id, relate: "library", fields: "name" }
  )
  return data.data[0]?.relationships?.library?.data[0]?.id ?? null
}

export async function isInLibrary(music: MusicKitInstance, kind: LibraryKind, id: string) {
  if (justRemoved.has(`${kind}:${id}`)) return false
  if (justAdded.has(`${kind}:${id}`)) return true
  return (await libraryIdOf(music, kind, id)) !== null
}

/** 곡이 보관함에 있는지. 보관함에서 불러온 곡은 이미 있어요 */
export function isTrackInLibrary(music: MusicKitInstance, track: Track) {
  if (justRemoved.has(`songs:${track.id}`)) return Promise.resolve(false)
  if (track.libraryId) return Promise.resolve(true)
  return isInLibrary(music, "songs", track.id)
}

export function addTrackToLibrary(music: MusicKitInstance, track: Track) {
  return addToLibrary(music, "songs", songRef(track).id)
}

/**
 * 곡을 내 보관함에서 지워요. 공식 API 에는 없어서 우리 서버의 amp 프록시로 보내요 (music.apple.com 과 같은 길).
 * 보관함 화면의 곡은 보관함 아이디가 있고, 다른 화면의 곡은 카탈로그로 보관함 아이디를 찾아요.
 */
export async function removeTrackFromLibrary(music: MusicKitInstance, track: Track) {
  const libraryId = track.libraryId ?? (await libraryIdOf(music, "songs", track.id))
  // 방금 담은 곡은 Apple 이 몇 초 동안 보관함 아이디를 안 알려 줘요. 그때는 지운 척하지 말고 실패로 알려요
  if (!libraryId) throw new Error("보관함에서 이 곡을 찾지 못했어요")
  await deleteMe(music, `/v1/me/library/songs/${encodeURIComponent(libraryId)}`)
  justRemoved.add(`songs:${track.id}`)
  justAdded.delete(`songs:${track.id}`)
  justAdded.delete(`songs:${songRef(track).id}`)
}

/** 이번에 보관함에서 지운 곡인지. 보관함 목록을 새로 받기 전에도 바로 숨기려고 써요 */
export function wasRemovedFromLibrary(track: Track) {
  return justRemoved.has(`songs:${track.id}`)
}

export function wasRemovedFromLibraryId(libraryId: string) {
  return removedLibraryIds.has(libraryId)
}

/** 앨범·플레이리스트를 가리키는 아이디. 카탈로그 화면은 catalogId, 보관함 화면은 libraryId 가 있어요 */
export type CollectionRef = { kind: "albums" | "playlists"; catalogId?: string; libraryId?: string }

/** 보관함 곡 목록을 100곡씩 이어서 받아요. 빈 플레이리스트의 첫 404만 빈 목록으로 봐요 */
async function fetchLibraryTrackPages(
  music: MusicKitInstance,
  path: string,
  emptyOnNotFound = false
): Promise<AmSong[]> {
  const items: AmSong[] = []
  let offset = 0
  while (offset < LIBRARY_TRACK_PAGE_LIMIT) {
    let page: AmList<AmSong>
    try {
      page = await fetchMeJson<AmList<AmSong>>(music, path, { limit: 100, offset })
    } catch (error) {
      // 빈 플레이리스트는 공식 MusicKit·amp 모두 404. MeApiError만 보면 공식 쪽을 놓쳐요
      if (emptyOnNotFound && offset === 0 && isAppleNotFoundError(error)) return []
      throw error
    }
    items.push(...page.data)
    if (shouldRejectIncompleteTrackList(items.length, Boolean(page.next))) {
      throw new Error("보관함 곡 목록이 너무 커서 전체를 안전하게 불러오지 못했어요")
    }
    // A short page can still have more pages. Stopping there would drop the rest on a full rewrite.
    if (!page.next) return items
    if (page.data.length === 0) {
      throw new Error("보관함 곡 목록을 끝까지 불러오지 못했어요")
    }
    offset += page.data.length
  }
  throw new Error("보관함 곡 목록이 너무 커서 전체를 안전하게 불러오지 못했어요")
}

/** 보관함 앨범의 곡을 전부 받아요 (한 페이지 100곡이라 여러 번 받아요) */
async function fetchAlbumLibraryTracks(music: MusicKitInstance, libraryAlbumId: string): Promise<AmSong[]> {
  return fetchLibraryTrackPages(music, `/v1/me/library/albums/${encodeURIComponent(libraryAlbumId)}/tracks`)
}

/**
 * 앨범·플레이리스트를 내 보관함에서 지워요 (amp 프록시, music.apple.com 과 같은 길).
 * - 플레이리스트는 DELETE 한 번이면 돼요.
 * - 앨범은 DELETE 가 204 를 줘도 안 지워져요 (2026-12-10 확인). 그래서 앨범 안의 보관함 곡을 하나씩 지워요.
 *   곡이 다 빠지면 앨범도 보관함에서 사라져요. (예전엔 첫 100곡만 지워서 큰 앨범이 다시 살아났어요)
 */
export async function removeCollectionFromLibrary(music: MusicKitInstance, ref: CollectionRef) {
  const libraryId = ref.libraryId ?? (ref.catalogId ? await libraryIdOf(music, ref.kind, ref.catalogId) : null)
  if (!libraryId) throw new Error("보관함에서 찾지 못했어요")
  if (ref.kind === "playlists") {
    await deleteMe(music, `/v1/me/library/playlists/${encodeURIComponent(libraryId)}`)
  } else {
    const tracks = await fetchAlbumLibraryTracks(music, libraryId)
    for (const song of tracks) {
      await deleteMe(music, `/v1/me/library/songs/${encodeURIComponent(song.id)}`)
      // 보관함 노래 목록에서도 바로 빠지게 (곡 아이디는 카탈로그 아이디가 있으면 그걸 써요)
      justRemoved.add(`songs:${song.attributes?.playParams?.catalogId ?? song.id}`)
    }
  }
  removedLibraryIds.add(libraryId)
  if (ref.catalogId) {
    justRemoved.add(`${ref.kind}:${ref.catalogId}`)
    justAdded.delete(`${ref.kind}:${ref.catalogId}`)
  }
}

/** 좋아요(1)를 눌렀는지 */
export async function isLoved(music: MusicKitInstance, track: Track) {
  const ref = songRef(track)
  const { data } = await music.api.music<AmList<{ attributes?: { value: number } }>>(
    `/v1/me/ratings/${ref.type}`,
    { ids: ref.id }
  )
  return data.data[0]?.attributes?.value === 1
}

export function setLoved(music: MusicKitInstance, track: Track, loved: boolean) {
  const ref = songRef(track)
  const path = `/v1/me/ratings/${ref.type}/${encodeURIComponent(ref.id)}`
  return loved
    ? send(music, path, "PUT", { type: "rating", attributes: { value: 1 } })
    : send(music, path, "DELETE")
}

/** 곡을 넣을 수 있는 내 플레이리스트 (남이 만든 걸 담아 둔 건 빼요). 100개씩 이어서 최대 500개 */
export async function getEditablePlaylists(music: MusicKitInstance) {
  const out: { id: string; name: string }[] = []
  let offset = 0
  while (offset < 500) {
    const page = await fetchMeJson<AmList<AmPlaylist>>(music, "/v1/me/library/playlists", {
      limit: 100,
      offset,
    })
    for (const p of page.data) {
      if (p.attributes?.canEdit) out.push({ id: p.id, name: p.attributes.name })
    }
    if (!page.next || page.data.length === 0) break
    offset += page.data.length
  }
  return out
}

export function addToPlaylist(music: MusicKitInstance, playlistId: string, tracks: Track[]) {
  return send(music, `/v1/me/library/playlists/${encodeURIComponent(playlistId)}/tracks`, "POST", {
    data: tracks.map(songRef),
  })
}

/** 내 플레이리스트(p.xxx)의 이름·설명을 바꿔요. 공식 API 에는 없어서 amp 프록시로 보내요 */
export function editPlaylist(music: MusicKitInstance, libraryId: string, name: string, description: string) {
  return writeMe(music, "PATCH", `/v1/me/library/playlists/${encodeURIComponent(libraryId)}`, {
    attributes: { name, description },
  })
}

/** 화면에서 본 앞쪽 곡 목록과 Apple 쪽 목록이 달라서(다른 기기에서 바꿨을 때) 고치지 않았어요 */
export class PlaylistChangedError extends Error {
  constructor() {
    super("플레이리스트가 다른 곳에서 바뀌었어요")
  }
}

/** 플레이리스트 곡 목록 전체를 원래 종류(곡·뮤직비디오)까지 그대로 받아요. 곡이 없으면 Apple 이 404를 줘요 */
async function fetchPlaylistItems(music: MusicKitInstance, playlistId: string): Promise<AmSong[]> {
  return fetchLibraryTrackPages(
    music,
    `/v1/me/library/playlists/${encodeURIComponent(playlistId)}/tracks`,
    true
  )
}

/**
 * 내 플레이리스트의 곡을 빼거나 순서를 바꿔요. 공식 API 에는 없어서 amp 프록시로 목록을 통째로 PUT 해요.
 * - shownIds: 화면에 보이던 곡들의 보관함 아이디 (앞쪽 N곡. 화면은 1,000곡까지만 불러와요)
 * - order: 새 순서. shownIds 의 자리 번호를 새 순서대로 (뺀 곡은 넣지 않아요)
 * 화면에 안 보이는 항목(뮤직비디오·1,000곡 넘는 뒷부분)은 그대로 남겨 둬요.
 * 앞쪽 목록이 Apple 과 다르면 곡을 잃지 않게 PlaylistChangedError 를 던져요.
 */
export async function editPlaylistTracks(
  music: MusicKitInstance,
  playlistId: string,
  shownIds: readonly string[],
  order: readonly number[]
): Promise<void> {
  const items = await fetchPlaylistItems(music, playlistId)
  const songs = items.filter((item) => songToTrack(item) !== null)
  // 화면은 앞쪽만 보여줄 수 있어요. 앞 N곡이 shownIds 와 같으면 뒤는 손대지 않아요
  if (shownIds.length > songs.length || songs.some((item, i) => i < shownIds.length && item.id !== shownIds[i])) {
    throw new PlaylistChangedError()
  }
  const head = songs.slice(0, shownIds.length)
  if (
    order.some((i) => !Number.isInteger(i) || i < 0 || i >= head.length) ||
    new Set(order).size !== order.length
  ) {
    throw new Error("잘못된 순서예요")
  }

  const next: AmSong[] = []
  let songOrdinal = 0
  let orderPos = 0
  for (const item of items) {
    if (songToTrack(item) === null) {
      next.push(item)
      continue
    }
    if (songOrdinal < head.length) {
      if (orderPos < order.length) next.push(head[order[orderPos++]])
      songOrdinal++
    } else {
      next.push(item)
      songOrdinal++
    }
  }
  await writeMe(music, "PUT", `/v1/me/library/playlists/${encodeURIComponent(playlistId)}/tracks`, {
    data: next.map((item) => ({ id: item.id, type: item.type })),
  })
}

export function createPlaylist(music: MusicKitInstance, name: string, tracks: Track[]) {
  return send(music, "/v1/me/library/playlists", "POST", {
    attributes: { name },
    relationships: { tracks: { data: tracks.map(songRef) } },
  })
}
