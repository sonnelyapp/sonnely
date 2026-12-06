"use server"

import { AVATAR_MAX_BYTES, mediaKeyFromUrl, publicMediaUrl } from "@/lib/media"
import { createUploadUrl, deleteObjects, getObjectInfo, isR2Configured } from "@/lib/r2"
import { createClient } from "@/lib/supabase/server"

type Fail = { ok: false; error: string }

async function authorize() {
  const supabase = await createClient()
  if (!supabase) return { ok: false as const, error: "아직 로그인 서버가 연결되지 않았어요." }
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return { ok: false as const, error: "로그인이 필요해요." }
  return { ok: true as const, supabase, userId }
}

/**
 * 새 프로필 사진 올릴 주소 받기. 파일 이름에 시각을 넣어서
 * 예전 사진이 브라우저·CDN에 남아 있어도 새 사진이 바로 보이게 해요.
 */
export async function prepareAvatarUpload(
  size: number
): Promise<Fail | { ok: true; key: string; uploadUrl: string }> {
  if (!isR2Configured) return { ok: false, error: "아직 저장소가 연결되지 않았어요." }
  if (!(size > 0 && size <= AVATAR_MAX_BYTES)) {
    return { ok: false, error: "사진이 너무 커요. 다른 사진으로 해 주세요." }
  }
  const auth = await authorize()
  if (!auth.ok) return auth

  const key = `avatars/${auth.userId}/${Date.now()}.jpg`
  const uploadUrl = await createUploadUrl(key, "image/jpeg")
  return { ok: true, key, uploadUrl }
}

/** 올린 사진으로 바꾸거나(key), 사진을 지워요(null). 예전에 올린 사진 파일은 지워요 */
export async function setAvatar(
  key: string | null
): Promise<Fail | { ok: true; avatarUrl: string | null }> {
  const auth = await authorize()
  if (!auth.ok) return auth

  let avatarUrl: string | null = null
  if (key !== null) {
    // 브라우저가 보낸 경로는 내 프로필 사진 경로 모양일 때만 믿어요
    if (!new RegExp(`^avatars/${auth.userId}/\\d+\\.jpg$`).test(key)) {
      return { ok: false, error: "잘못된 요청이에요." }
    }
    const info = await getObjectInfo(key)
    if (!info || info.size > AVATAR_MAX_BYTES) {
      return { ok: false, error: "사진이 올라가지 않았어요. 다시 시도해 주세요." }
    }
    avatarUrl = publicMediaUrl(key) ?? null
  }

  const { data: before } = await auth.supabase
    .from("profiles")
    .select("avatar_url")
    .eq("id", auth.userId)
    .maybeSingle()

  const { error } = await auth.supabase
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("id", auth.userId)
  if (error) {
    console.error("[profile] setAvatar", error.message)
    return { ok: false, error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." }
  }

  // 예전 사진이 우리 저장소에 올린 내 사진이면 지워요 (구글 사진 주소는 그대로 둬요)
  const oldKey = mediaKeyFromUrl(before?.avatar_url)
  if (oldKey && oldKey !== key && oldKey.startsWith(`avatars/${auth.userId}/`)) {
    await deleteObjects([oldKey])
  }
  return { ok: true, avatarUrl }
}
