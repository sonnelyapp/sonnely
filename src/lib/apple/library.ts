/**
 * 내 Apple Music 보관함에 담고, 좋아요를 누르고, 플레이리스트를 만드는 요청.
 * 모두 Apple ID를 연결한 MusicKit으로 브라우저에서 불러요.
 * https://developer.apple.com/documentation/applemusicapi/managing-a-user-s-library
 */

import type { Track } from "@/lib/types"
import { fetchMeJson } from "./me-client"
import type { MusicKitInstance } from "./musickit-client"
import { STOREFRONT } from "./storefront"
import type { AmList, AmPlaylist } from "./types"

/** 보관함에 담을 수 있는 카탈로그 항목 */
export type LibraryKind = "songs" | "albums" | "playlists"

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

export async function addToLibrary(music: MusicKitInstance, kind: LibraryKind, id: string) {
  await send(music, `/v1/me/library?ids[${kind}]=${encodeURIComponent(id)}`, "POST")
  justAdded.add(`${kind}:${id}`)
}

export async function isInLibrary(music: MusicKitInstance, kind: LibraryKind, id: string) {
  if (justAdded.has(`${kind}:${id}`)) return true
  const { data } = await music.api.music<AmList<{ relationships?: { library?: { data: unknown[] } } }>>(
    `/v1/catalog/${STOREFRONT}/${kind}`,
    { ids: id, relate: "library", fields: "name" }
  )
  return (data.data[0]?.relationships?.library?.data.length ?? 0) > 0
}

/** 곡이 보관함에 있는지. 보관함에서 불러온 곡은 이미 있어요 */
export function isTrackInLibrary(music: MusicKitInstance, track: Track) {
  if (track.libraryId) return Promise.resolve(true)
  return isInLibrary(music, "songs", track.id)
}

export function addTrackToLibrary(music: MusicKitInstance, track: Track) {
  return addToLibrary(music, "songs", songRef(track).id)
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

export function createPlaylist(music: MusicKitInstance, name: string, tracks: Track[]) {
  return send(music, "/v1/me/library/playlists", "POST", {
    attributes: { name },
    relationships: { tracks: { data: tracks.map(songRef) } },
  })
}
