/**
 * 내 Apple Music 보관함에 담고, 좋아요를 누르고, 플레이리스트를 만드는 요청.
 * 모두 Apple ID를 연결한 MusicKit으로 브라우저에서 불러요.
 * https://developer.apple.com/documentation/applemusicapi/managing-a-user-s-library
 */

import type { Track } from "@/lib/types"
import { deleteMe, fetchMeJson, patchMe } from "./me-client"
import type { MusicKitInstance } from "./musickit-client"
import { STOREFRONT } from "./storefront"
import type { AmList, AmPlaylist, AmSong } from "./types"

/** 보관함에 담을 수 있는 카탈로그 항목 */
type LibraryKind = "songs" | "albums" | "playlists"

type SongRef = { id: string; type: "songs" | "library-songs" }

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

/** 이번에 지운 보관함 앨범·플레이리스트 아이디 (l.xxx, p.xxx). 보관함 목록·왼쪽 메뉴에서 바로 숨겨요 */
const removedLibraryIds = new Set<string>()

export function wasRemovedFromLibraryId(libraryId: string) {
  return removedLibraryIds.has(libraryId)
}

/** 앨범·플레이리스트를 가리키는 아이디. 카탈로그 화면은 catalogId, 보관함 화면은 libraryId 가 있어요 */
export type CollectionRef = { kind: "albums" | "playlists"; catalogId?: string; libraryId?: string }

/**
 * 앨범·플레이리스트를 내 보관함에서 지워요 (amp 프록시, music.apple.com 과 같은 길).
 * - 플레이리스트는 DELETE 한 번이면 돼요.
 * - 앨범은 DELETE 가 204 를 줘도 안 지워져요 (2026-12-10 확인). 그래서 앨범 안의 보관함 곡을 하나씩 지워요.
 *   곡이 다 빠지면 앨범도 보관함에서 사라져요.
 */
export async function removeCollectionFromLibrary(music: MusicKitInstance, ref: CollectionRef) {
  const libraryId = ref.libraryId ?? (ref.catalogId ? await libraryIdOf(music, ref.kind, ref.catalogId) : null)
  if (!libraryId) throw new Error("보관함에서 찾지 못했어요")
  const id = encodeURIComponent(libraryId)
  if (ref.kind === "playlists") {
    await deleteMe(music, `/v1/me/library/playlists/${id}`)
  } else {
    const { data } = await fetchMeJson<AmList<AmSong>>(music, `/v1/me/library/albums/${id}/tracks`, { limit: 100 })
    for (const song of data) {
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

/** 곡을 넣을 수 있는 내 플레이리스트 (남이 만든 걸 담아 둔 건 빼요) */
export async function getEditablePlaylists(music: MusicKitInstance) {
  const data = await fetchMeJson<AmList<AmPlaylist>>(music, "/v1/me/library/playlists", {
    limit: 100,
  })
  return data.data.flatMap((p) =>
    p.attributes?.canEdit ? [{ id: p.id, name: p.attributes.name }] : []
  )
}

export function addToPlaylist(music: MusicKitInstance, playlistId: string, tracks: Track[]) {
  return send(music, `/v1/me/library/playlists/${encodeURIComponent(playlistId)}/tracks`, "POST", {
    data: tracks.map(songRef),
  })
}

/** 내 플레이리스트(p.xxx)의 이름·설명을 바꿔요. 공식 API 에는 없어서 amp 프록시로 보내요 */
export function editPlaylist(music: MusicKitInstance, libraryId: string, name: string, description: string) {
  return patchMe(music, `/v1/me/library/playlists/${encodeURIComponent(libraryId)}`, {
    attributes: { name, description },
  })
}

export function createPlaylist(music: MusicKitInstance, name: string, tracks: Track[]) {
  return send(music, "/v1/me/library/playlists", "POST", {
    attributes: { name },
    relationships: { tracks: { data: tracks.map(songRef) } },
  })
}
