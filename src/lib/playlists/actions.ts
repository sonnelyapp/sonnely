"use server"

import { PLAYLIST_DESCRIPTION_MAX, PLAYLIST_TITLE_MAX } from "@/lib/playlist-limits"
import { createClient } from "@/lib/supabase/server"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type PlaylistError = "login" | "invalid" | "limit" | "failed"
type Result<T = object> = ({ ok: true } & T) | { ok: false; error: PlaylistError }

async function getUser() {
  const supabase = await createClient()
  if (!supabase) return null
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  return userId ? { supabase, userId } : null
}

function cleanTitle(title: string): string | null {
  const t = title.trim().replace(/\s+/g, " ")
  return t.length >= 1 && t.length <= PLAYLIST_TITLE_MAX ? t : null
}

/** DB의 개수 제한(트리거)에 걸렸는지 */
function isLimitError(message: string) {
  return message.includes("limit reached")
}

/** 새 플레이리스트. trackId를 주면 만들면서 그 곡을 바로 담아요 */
export async function createPlaylist(
  title: string,
  trackId?: string
): Promise<Result<{ id: string }>> {
  const ctx = await getUser()
  if (!ctx) return { ok: false, error: "login" }
  const clean = cleanTitle(title)
  if (!clean || (trackId && !UUID.test(trackId))) return { ok: false, error: "invalid" }

  const { data, error } = await ctx.supabase
    .from("playlists")
    .insert({ owner_id: ctx.userId, title: clean })
    .select("id")
    .single()
  if (error || !data) {
    if (error && isLimitError(error.message)) return { ok: false, error: "limit" }
    console.error("[playlists] create", error?.message)
    return { ok: false, error: "failed" }
  }

  if (trackId) {
    const { error: addError } = await ctx.supabase
      .from("playlist_tracks")
      .insert({ playlist_id: data.id, track_id: trackId })
    if (addError) console.error("[playlists] create add track", addError.message)
  }
  return { ok: true, id: data.id as string }
}

/** 이름·소개·공개 여부 바꾸기. 만든 사람만 바꿀 수 있게 RLS가 막아요 */
export async function updatePlaylist(
  id: string,
  input: { title: string; description: string; isPublic: boolean }
): Promise<Result> {
  const ctx = await getUser()
  if (!ctx) return { ok: false, error: "login" }
  const title = cleanTitle(input.title)
  const description = input.description.trim()
  if (!UUID.test(id) || !title || description.length > PLAYLIST_DESCRIPTION_MAX) {
    return { ok: false, error: "invalid" }
  }

  const { data, error } = await ctx.supabase
    .from("playlists")
    .update({
      title,
      description: description || null,
      is_public: input.isPublic,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("owner_id", ctx.userId)
    .select("id")
  if (error || !data?.length) {
    if (error) console.error("[playlists] update", error.message)
    return { ok: false, error: "failed" }
  }
  return { ok: true }
}

/** 플레이리스트 삭제 (곡은 지워지지 않고 목록만 없어져요) */
export async function deletePlaylist(id: string): Promise<Result> {
  const ctx = await getUser()
  if (!ctx) return { ok: false, error: "login" }
  if (!UUID.test(id)) return { ok: false, error: "invalid" }

  const { data, error } = await ctx.supabase
    .from("playlists")
    .delete()
    .eq("id", id)
    .eq("owner_id", ctx.userId)
    .select("id")
  if (error || !data?.length) {
    if (error) console.error("[playlists] delete", error.message)
    return { ok: false, error: "failed" }
  }
  return { ok: true }
}

/** 곡 담기/빼기 */
export async function setPlaylistTrack(
  playlistId: string,
  trackId: string,
  add: boolean
): Promise<Result> {
  const ctx = await getUser()
  if (!ctx) return { ok: false, error: "login" }
  if (!UUID.test(playlistId) || !UUID.test(trackId)) return { ok: false, error: "invalid" }

  const { error } = add
    ? await ctx.supabase
        .from("playlist_tracks")
        .upsert({ playlist_id: playlistId, track_id: trackId }, { ignoreDuplicates: true })
    : await ctx.supabase
        .from("playlist_tracks")
        .delete()
        .eq("playlist_id", playlistId)
        .eq("track_id", trackId)
  if (error) {
    if (isLimitError(error.message)) return { ok: false, error: "limit" }
    console.error("[playlists] setTrack", error.message)
    return { ok: false, error: "failed" }
  }
  return { ok: true }
}

export type PlaylistChoice = { id: string; title: string; isPublic: boolean; hasTrack: boolean }

/** "담기" 메뉴용: 내 플레이리스트 목록과 이 곡이 이미 들어 있는지 */
export async function getPlaylistChoices(
  trackId: string
): Promise<Result<{ playlists: PlaylistChoice[] }>> {
  const ctx = await getUser()
  if (!ctx) return { ok: false, error: "login" }
  if (!UUID.test(trackId)) return { ok: false, error: "invalid" }

  const { data, error } = await ctx.supabase
    .from("playlists")
    .select("id, title, is_public, has:playlist_tracks ( track_id )")
    .eq("owner_id", ctx.userId)
    .eq("has.track_id", trackId)
    .order("updated_at", { ascending: false })
    .limit(100)
  if (error) {
    console.error("[playlists] choices", error.message)
    return { ok: false, error: "failed" }
  }
  return {
    ok: true,
    playlists: (data ?? []).map((p) => ({
      id: p.id as string,
      title: p.title as string,
      isPublic: p.is_public as boolean,
      hasTrack: ((p.has as unknown[]) ?? []).length > 0,
    })),
  }
}
