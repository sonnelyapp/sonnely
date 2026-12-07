import "server-only"

import { cache } from "react"
import { createServerClient } from "@supabase/ssr"
import { io } from "next/cache"
import { cookies } from "next/headers"

import { isSupabaseConfigured, supabaseKey, supabaseUrl } from "./config"

/**
 * 서버(페이지, 서버 액션, API)용 Supabase 클라이언트.
 * 요청마다 새로 만들어야 해서 함수로 제공해요.
 * Supabase가 설정되지 않았으면 null을 돌려줘요.
 */
export async function createClient() {
  if (!isSupabaseConfigured) return null
  const cookieStore = await cookies()
  // Supabase 클라이언트는 만들 때 현재 시각을 읽어서, 요청 시점에만 실행되게 해요
  await io()

  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        } catch {
          // 서버 컴포넌트에서는 쿠키를 쓸 수 없어요.
          // 세션 갱신은 proxy.ts가 맡으니 여기서는 무시해도 돼요.
        }
      },
    },
  })
}

export type CurrentUser = {
  id: string
  handle: string
  displayName: string
  avatarUrl: string | null
  /** 아티스트로 등록해서 곡을 올릴 수 있는지 */
  isArtist: boolean
}

/**
 * 로그인한 사용자와 프로필. 로그인하지 않았으면 null.
 * 헤더의 알림·프로필 메뉴처럼 한 화면에서 여러 번 불러도 요청당 한 번만 조회해요.
 */
export const getCurrentUser = cache(async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient()
  if (!supabase) return null

  const { data: claimsData } = await supabase.auth.getClaims()
  const userId = claimsData?.claims?.sub
  if (!userId) return null

  const { data: profile } = await supabase
    .from("profiles")
    .select("handle, display_name, avatar_url, is_artist")
    .eq("id", userId)
    .maybeSingle()

  if (!profile) return null
  return {
    id: userId,
    handle: profile.handle,
    displayName: profile.display_name,
    avatarUrl: profile.avatar_url,
    isArtist: profile.is_artist ?? false,
  }
})
