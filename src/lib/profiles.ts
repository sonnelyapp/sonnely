import "server-only"

import { createClient } from "./supabase/server"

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
