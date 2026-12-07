import "server-only"

import { createClient } from "./supabase/server"
import { fetchTracksByIds } from "./tracks"
import type { Track } from "./types"

/** 보관함 한 줄: 곡과, 좋아요를 누른/들은 시각 */
export type LibraryItem = { track: Track; at: string }

const LIMIT = 100

/** 내가 좋아요한 곡. 최근에 누른 것부터. 로그인 안 했으면 null */
export async function fetchLikedTracks(): Promise<LibraryItem[] | null> {
  const supabase = await createClient()
  if (!supabase) return null
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return null

  const { data, error } = await supabase
    .from("likes")
    .select("track_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(LIMIT)
  if (error) {
    console.error("[library] fetchLikedTracks", error.message)
    return []
  }
  return withTracks(data.map((r) => ({ id: r.track_id as string, at: r.created_at as string })))
}

/** 내가 최근에 들은 곡 (다른 사람 곡만 기록돼요). 로그인 안 했으면 null */
export async function fetchRecentPlays(): Promise<LibraryItem[] | null> {
  const supabase = await createClient()
  if (!supabase) return null
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims?.sub) return null

  const { data, error } = await supabase.rpc("my_recent_plays", { p_limit: LIMIT })
  if (error) {
    console.error("[library] fetchRecentPlays", error.message)
    return []
  }
  const rows = (data ?? []) as { track_id: string; played_at: string }[]
  return withTracks(rows.map((r) => ({ id: r.track_id, at: r.played_at })))
}

async function withTracks(rows: { id: string; at: string }[]): Promise<LibraryItem[]> {
  const tracks = await fetchTracksByIds(rows.map((r) => r.id))
  const byId = new Map(tracks.map((t) => [t.id, t]))
  return rows.flatMap((r) => {
    const track = byId.get(r.id)
    return track ? [{ track, at: r.at }] : []
  })
}
