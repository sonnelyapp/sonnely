import "server-only"

import { createClient } from "./supabase/server"
import { likePattern } from "./tracks"

export type Profile = {
  id: string
  handle: string
  displayName: string
  bio: string | null
  avatarUrl: string | null
  createdAt: string
}

export const HANDLE_PATTERN = /^[a-z0-9_]{3,20}$/

/** 핸들로 프로필 찾기. 없거나 Supabase가 설정되지 않았으면 null */
export async function fetchProfileByHandle(handle: string): Promise<Profile | null> {
  const normalized = decodeURIComponent(handle).toLowerCase()
  if (!HANDLE_PATTERN.test(normalized)) return null
  const supabase = await createClient()
  if (!supabase) return null

  const { data } = await supabase
    .from("profiles")
    .select("id, handle, display_name, bio, avatar_url, created_at")
    .eq("handle", normalized)
    .maybeSingle()
  if (!data) return null

  return {
    id: data.id,
    handle: data.handle,
    displayName: data.display_name,
    bio: data.bio,
    avatarUrl: data.avatar_url,
    createdAt: data.created_at,
  }
}

export type ArtistHit = Pick<Profile, "id" | "handle" | "displayName" | "avatarUrl">

/** 이름이나 핸들로 아티스트 찾기 */
export async function searchArtists(query: string, limit = 10): Promise<ArtistHit[]> {
  const supabase = await createClient()
  if (!supabase) return []

  const handleQuery = query.replace(/^@/, "").toLowerCase()
  const columns = "id, handle, display_name, avatar_url"
  const [byName, byHandle] = await Promise.all([
    supabase
      .from("profiles")
      .select(columns)
      .ilike("display_name", likePattern(query))
      .limit(limit),
    // 핸들에 쓸 수 있는 글자로만 된 검색어일 때만 핸들도 찾아요
    /^[a-z0-9_]{1,20}$/.test(handleQuery)
      ? supabase
          .from("profiles")
          .select(columns)
          .ilike("handle", likePattern(handleQuery))
          .limit(limit)
      : Promise.resolve({ data: [] }),
  ])

  const seen = new Set<string>()
  const hits: ArtistHit[] = []
  for (const row of [...(byName.data ?? []), ...(byHandle.data ?? [])]) {
    if (seen.has(row.id)) continue
    seen.add(row.id)
    hits.push({
      id: row.id,
      handle: row.handle,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
    })
  }
  return hits.slice(0, limit)
}

/** 지금 로그인한 사람의 프로필 (수정 화면용) */
export async function fetchMyProfile(): Promise<Profile | null> {
  const supabase = await createClient()
  if (!supabase) return null
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return null

  const { data } = await supabase
    .from("profiles")
    .select("id, handle, display_name, bio, avatar_url, created_at")
    .eq("id", userId)
    .maybeSingle()
  if (!data) return null

  return {
    id: data.id,
    handle: data.handle,
    displayName: data.display_name,
    bio: data.bio,
    avatarUrl: data.avatar_url,
    createdAt: data.created_at,
  }
}
