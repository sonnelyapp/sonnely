import "server-only"

import { publicMediaUrl } from "./media"
import { createClient } from "./supabase/server"
import { fetchTracksByIds } from "./tracks"
import type { Track } from "./types"

/** 플레이리스트 커버 모자이크에 쓰는 곡 커버 */
export type PlaylistCoverItem = { hue: number; url?: string }

export type PlaylistSummary = {
  id: string
  title: string
  description?: string
  isPublic: boolean
  updatedAt: string
  trackCount: number
  /** 먼저 담은 곡 4개의 커버 */
  covers: PlaylistCoverItem[]
  owner: { id: string; handle: string; name: string }
}

export type PlaylistDetail = PlaylistSummary & {
  tracks: Track[]
  /** 보는 사람이 만든 플레이리스트인지 */
  isMine: boolean
}

type SummaryRow = {
  id: string
  title: string
  description: string | null
  is_public: boolean
  updated_at: string
  owner_id: string
  owner: { handle: string; display_name: string } | null
  track_count: { count: number }[]
  items: { track: { cover_key: string | null; cover_hue: number } | null }[]
}

const SUMMARY_COLUMNS = `
  id, title, description, is_public, updated_at, owner_id,
  owner:profiles!playlists_owner_id_fkey ( handle, display_name ),
  track_count:playlist_tracks ( count ),
  items:playlist_tracks ( added_at, track:tracks ( cover_key, cover_hue ) )
`

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function toSummary(row: SummaryRow): PlaylistSummary {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? undefined,
    isPublic: row.is_public,
    updatedAt: row.updated_at,
    trackCount: row.track_count[0]?.count ?? 0,
    covers: row.items.flatMap((i) =>
      i.track ? [{ hue: i.track.cover_hue, url: publicMediaUrl(i.track.cover_key) }] : []
    ),
    owner: {
      id: row.owner_id,
      handle: row.owner?.handle ?? "",
      name: row.owner?.display_name ?? "알 수 없음",
    },
  }
}

/** 어떤 사람의 플레이리스트 목록. 본인이면 비공개도 보여요 (RLS가 걸러줘요) */
export async function fetchUserPlaylists(ownerId: string): Promise<PlaylistSummary[]> {
  const supabase = await createClient()
  if (!supabase) return []
  const { data, error } = await supabase
    .from("playlists")
    .select(SUMMARY_COLUMNS)
    .eq("owner_id", ownerId)
    .order("updated_at", { ascending: false })
    .order("added_at", { referencedTable: "items", ascending: true })
    .limit(4, { referencedTable: "items" })
    .limit(100)
  if (error) {
    console.error("[playlists] fetchUserPlaylists", error.message)
    return []
  }
  return (data as unknown as SummaryRow[]).map(toSummary)
}

/** 내 플레이리스트 목록. 로그인 안 했으면 null */
export async function fetchMyPlaylists(): Promise<PlaylistSummary[] | null> {
  const supabase = await createClient()
  if (!supabase) return null
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return null
  return fetchUserPlaylists(userId)
}

/** 플레이리스트 하나와 담긴 곡들 (담은 순서). 없거나 볼 수 없으면 null */
export async function fetchPlaylist(id: string): Promise<PlaylistDetail | null> {
  if (!UUID.test(id)) return null
  const supabase = await createClient()
  if (!supabase) return null

  const [{ data: claims }, { data: row }, { data: items }] = await Promise.all([
    supabase.auth.getClaims(),
    supabase
      .from("playlists")
      .select(SUMMARY_COLUMNS)
      .eq("id", id)
      .order("added_at", { referencedTable: "items", ascending: true })
      .limit(4, { referencedTable: "items" })
      .maybeSingle(),
    supabase
      .from("playlist_tracks")
      .select("track_id")
      .eq("playlist_id", id)
      .order("added_at", { ascending: true })
      .limit(300),
  ])
  if (!row) return null

  const summary = toSummary(row as unknown as SummaryRow)
  const tracks = await fetchTracksByIds((items ?? []).map((i) => i.track_id as string))
  return {
    ...summary,
    tracks,
    isMine: claims?.claims?.sub === summary.owner.id,
  }
}
