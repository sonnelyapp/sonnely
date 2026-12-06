"use server"

import { redirect } from "next/navigation"

import { createClient } from "@/lib/supabase/server"

export type ProfileFormState = {
  error?: string
  fields?: { displayName?: string; handle?: string; bio?: string }
}

const HANDLE_PATTERN = /^[a-z0-9_]{3,20}$/

/** 닉네임·핸들·소개 수정. 다른 칸은 DB 권한(컬럼 grant)으로 막혀 있어요 */
export async function updateProfile(
  _prev: ProfileFormState,
  formData: FormData
): Promise<ProfileFormState> {
  const displayName = String(formData.get("displayName") ?? "").trim()
  const handle = String(formData.get("handle") ?? "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase()
  const bio = String(formData.get("bio") ?? "").trim()
  const fields = { displayName, handle, bio }

  if (displayName.length < 1 || displayName.length > 30) {
    return { error: "닉네임은 1~30자로 입력해 주세요.", fields }
  }
  if (!HANDLE_PATTERN.test(handle)) {
    return { error: "핸들은 영어 소문자, 숫자, _ 로 3~20자예요.", fields }
  }
  if (bio.length > 300) return { error: "소개는 300자까지 쓸 수 있어요.", fields }

  const supabase = await createClient()
  if (!supabase) return { error: "아직 로그인 서버가 연결되지 않았어요.", fields }
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return { error: "로그인이 필요해요.", fields }

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName, handle, bio: bio || null })
    .eq("id", userId)

  if (error) {
    // 23505: 같은 핸들을 이미 다른 사람이 쓰고 있어요
    if (error.code === "23505") return { error: "이미 다른 사람이 쓰는 핸들이에요.", fields }
    console.error("[profile] updateProfile", error.message)
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요.", fields }
  }

  redirect(`/artist/${handle}`)
}
