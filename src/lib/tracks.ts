import "server-only"

import type { GenreId } from "./genres"
import { publicMediaUrl } from "./media"
import { createClient } from "./supabase/server"
import type { Track } from "./types"

type TrackRow = {
  id: string
  title: string
  description: string | null
  genre: GenreId
  duration_sec: number
  created_at: string
  audio_key: string
  cover_key: string | null
  cover_hue: number
  waveform: number[] | null
  is_hidden: boolean
  artist: { id: string; handle: string; display_name: string; avatar_url: string | null } | null
}

type StatsRow = {
  track_id: string
  loops: number
  likes: number
  unique_listeners_7d: number
  completes_7d: number
  likes_7d: number
}

const TRACK_COLUMNS = `
  id, title, description, genre, duration_sec, created_at,
  audio_key, cover_key, cover_hue, waveform, is_hidden,
  artist:profiles!tracks_artist_id_fkey ( id, handle, display_name, avatar_url )
`

type Client = NonNullable<Awaited<ReturnType<typeof createClient>>>

async function attachStats(supabase: Client, rows: TrackRow[]): Promise<Track[]> {
  if (rows.length === 0) return []
  const { data: stats } = await supabase.rpc("track_stats", {
    p_track_ids: rows.map((r) => r.id),
  })
  const byId = new Map((stats as StatsRow[] | null)?.map((s) => [s.track_id, s]))

  return rows.map((row) => {
    const s = byId.get(row.id)
    return {
      id: row.id,
      title: row.title,
      description: row.description ?? undefined,
      artist: {
        id: row.artist?.id ?? "",
        handle: row.artist?.handle ?? "",
        name: row.artist?.display_name ?? "알 수 없음",
        avatarUrl: row.artist?.avatar_url ?? undefined,
      },
      genre: row.genre,
      durationSec: row.duration_sec,
      createdAt: row.created_at,
      audioUrl: publicMediaUrl(row.audio_key),
      coverUrl: publicMediaUrl(row.cover_key),
      coverHue: row.cover_hue,
      waveform: row.waveform ?? undefined,
      hidden: row.is_hidden,
      stats: {
        loops: Number(s?.loops ?? 0),
        likes: Number(s?.likes ?? 0),
        uniqueListeners7d: Number(s?.unique_listeners_7d ?? 0),
        completes7d: Number(s?.completes_7d ?? 0),
        likes7d: Number(s?.likes_7d ?? 0),
      },
    }
  })
}

/** 최신곡·급상승 차트가 보는 기간 */
export const RECENT_UPLOAD_DAYS = 30

/**
 * 차트 계산에 쓸 곡들:
 * - 최근 30일 안에 올라온 곡 (최신곡)
 * - 올린 날짜와 상관없이 전체 인기 상위 곡 (랭크)과 지금 반응이 빠르게 느는 곡 (급상승)
 * 초기에는 곡 수가 적어서 한 번에 불러와 서버에서 순위를 계산해요.
 * 곡이 많아지면 chart_entries 예약 계산으로 바꿔요.
 * Supabase가 설정되지 않았으면 null.
 */
export async function fetchChartTracks(limit = 500): Promise<Track[] | null> {
  const supabase = await createClient()
  if (!supabase) return null

  const since = new Date(Date.now() - RECENT_UPLOAD_DAYS * 24 * 3_600_000).toISOString()
  const [recent, candidates] = await Promise.all([
    supabase
      .from("tracks")
      .select(TRACK_COLUMNS)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase.rpc("chart_candidates", { p_limit: limit }),
  ])

  if (recent.error) {
    console.error("[tracks] fetchChartTracks", recent.error.message)
    return []
  }
  const rows = recent.data as unknown as TrackRow[]

  // 차트 함수가 아직 없으면(SQL 실행 전) 최근 곡만으로 계산하고, 급상승은 예전 방식으로 대신해요
  if (candidates.error) {
    console.error("[tracks] chart_candidates", candidates.error.message)
  }
  const picked = (candidates.data as { track_id: string; rising_score: number }[] | null) ?? []
  const risingById = new Map(picked.map((c) => [c.track_id, Number(c.rising_score)]))
  const known = new Set(rows.map((r) => r.id))
  const olderIds = picked.map((c) => c.track_id).filter((id) => !known.has(id))

  // 주소 길이 제한을 넘지 않게 100개씩 나눠서 불러와요
  for (let i = 0; i < olderIds.length; i += 100) {
    const { data, error } = await supabase
      .from("tracks")
      .select(TRACK_COLUMNS)
      .in("id", olderIds.slice(i, i + 100))
    if (error) {
      console.error("[tracks] fetchChartTracks older", error.message)
      break
    }
    rows.push(...(data as unknown as TrackRow[]))
  }

  const tracks = await attachStats(supabase, rows)
  if (candidates.error) return tracks
  // 함수가 고른 급상승 곡이 아니면 지금 오르는 중이 아니에요 (점수 0)
  return tracks.map((t) => ({ ...t, risingScore: risingById.get(t.id) ?? 0 }))
}

export async function fetchTrack(id: string): Promise<Track | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const supabase = await createClient()
  if (!supabase) return null

  const { data, error } = await supabase
    .from("tracks")
    .select(TRACK_COLUMNS)
    .eq("id", id)
    .maybeSingle()

  if (error || !data) return null
  const [track] = await attachStats(supabase, [data as unknown as TrackRow])
  return track ?? null
}

/** 지금 사용자(로그인 안 했으면 userId: null)와 이 곡에 좋아요를 눌렀는지 */
export async function fetchLikeState(trackId: string): Promise<{ userId: string | null; loggedIn: boolean; liked: boolean }> {
  const supabase = await createClient()
  if (!supabase) return { userId: null, loggedIn: false, liked: false }

  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) return { userId: null, loggedIn: false, liked: false }

  const { count } = await supabase
    .from("likes")
    .select("track_id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("track_id", trackId)
  return { userId, loggedIn: true, liked: (count ?? 0) > 0 }
}

/** LIKE 검색에서 %, _ 를 글자 그대로 찾도록 바꿔요 */
export function likePattern(query: string): string {
  return `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
}

/** 제목으로 곡 찾기. 루프 수가 많은 곡부터 */
export async function searchTracks(query: string, limit = 30): Promise<Track[]> {
  const supabase = await createClient()
  if (!supabase) return []

  const { data, error } = await supabase
    .from("tracks")
    .select(TRACK_COLUMNS)
    .ilike("title", likePattern(query))
    .order("created_at", { ascending: false })
    .limit(limit)
  if (error) {
    console.error("[tracks] searchTracks", error.message)
    return []
  }
  const tracks = await attachStats(supabase, data as unknown as TrackRow[])
  return tracks.sort((a, b) => b.stats.loops - a.stats.loops)
}

/**
 * 내가 팔로우한 아티스트들의 최근 30일 새 곡.
 * 로그인하지 않았거나 팔로우한 사람이 없으면 빈 목록.
 */
export async function fetchFollowingTracks(limit = 6): Promise<Track[]> {
  const supabase = await createClient()
  if (!supabase) return []
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return []

  const { data: follows } = await supabase
    .from("follows")
    .select("following_id")
    .eq("follower_id", userId)
    .limit(1000)
  const artistIds = (follows ?? []).map((f) => f.following_id as string)
  if (artistIds.length === 0) return []

  const since = new Date(Date.now() - 30 * 24 * 3_600_000).toISOString()
  const { data, error } = await supabase
    .from("tracks")
    .select(TRACK_COLUMNS)
    .in("artist_id", artistIds)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(limit)
  if (error) {
    console.error("[tracks] fetchFollowingTracks", error.message)
    return []
  }
  return attachStats(supabase, data as unknown as TrackRow[])
}

/**
 * 주어진 순서 그대로 곡 불러오기 (보관함 등). 숨겨졌거나 지워진 곡은 빠져요.
 */
export async function fetchTracksByIds(ids: string[]): Promise<Track[]> {
  if (ids.length === 0) return []
  const supabase = await createClient()
  if (!supabase) return []

  const { data, error } = await supabase
    .from("tracks")
    .select(TRACK_COLUMNS)
    .in("id", ids)
    .eq("is_hidden", false)
  if (error) {
    console.error("[tracks] fetchTracksByIds", error.message)
    return []
  }
  const tracks = await attachStats(supabase, data as unknown as TrackRow[])
  const byId = new Map(tracks.map((t) => [t.id, t]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

/** 같은 아티스트의 다른 곡 */
export async function fetchArtistTracks(
  artistId: string,
  { excludeId, limit = 10 }: { excludeId?: string; limit?: number } = {}
): Promise<Track[]> {
  const supabase = await createClient()
  if (!supabase) return []

  let query = supabase
    .from("tracks")
    .select(TRACK_COLUMNS)
    .eq("artist_id", artistId)
    .order("created_at", { ascending: false })
    .limit(limit)
  if (excludeId) query = query.neq("id", excludeId)

  const { data } = await query
  return attachStats(supabase, (data ?? []) as unknown as TrackRow[])
}
