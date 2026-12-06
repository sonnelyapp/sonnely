"use server"

import { redirect } from "next/navigation"

import { mediaKeyFromUrl } from "@/lib/media"
import { deleteObjects } from "@/lib/r2"
import { createClient } from "@/lib/supabase/server"

export type DeleteAccountState = { error?: string }

/**
 * 회원 탈퇴. 핸들을 직접 입력해야 진행돼요.
 * DB에서 계정을 지우면 곡·좋아요·댓글이 함께 지워지고, 그다음 저장소의 파일을 지워요.
 */
export async function deleteAccount(
  _prev: DeleteAccountState,
  formData: FormData
): Promise<DeleteAccountState> {
  const confirm = String(formData.get("confirm") ?? "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase()

  const supabase = await createClient()
  if (!supabase) return { error: "아직 로그인 서버가 연결되지 않았어요." }
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return { error: "로그인이 필요해요." }

  const { data: profile } = await supabase
    .from("profiles")
    .select("handle, avatar_url")
    .eq("id", userId)
    .maybeSingle()
  if (!profile) return { error: "프로필을 찾을 수 없어요." }
  if (confirm !== profile.handle) return { error: "핸들이 맞지 않아요. 다시 입력해 주세요." }

  // 계정을 지우면 곡 정보도 사라지니, 지울 파일 경로를 먼저 모아 둬요
  const { data: tracks, error: tracksError } = await supabase
    .from("tracks")
    .select("audio_key, cover_key")
    .eq("artist_id", userId)
  if (tracksError) {
    console.error("[account] list tracks", tracksError.message)
    return { error: "탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요." }
  }
  const avatarKey = mediaKeyFromUrl(profile.avatar_url)
  const files = [
    ...(tracks ?? []).flatMap((t) => [t.audio_key as string, t.cover_key as string | null]),
    avatarKey?.startsWith(`avatars/${userId}/`) ? avatarKey : null,
  ]

  const { error } = await supabase.rpc("delete_my_account")
  if (error) {
    console.error("[account] delete_my_account", error.message)
    return { error: "탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요." }
  }

  await deleteObjects(files)
  // 계정이 없어졌으니 이 브라우저의 로그인 정보만 지워요
  await supabase.auth.signOut({ scope: "local" })
  redirect("/")
}
