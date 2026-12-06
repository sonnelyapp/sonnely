"use server"

import { redirect } from "next/navigation"

import { isGenreId } from "@/lib/genres"
import { COVER_EXTENSIONS, COVER_MAX_BYTES, COVER_TYPES, type CoverType } from "@/lib/media"
import { createUploadUrl, deleteObjects, getObjectInfo, isR2Configured } from "@/lib/r2"
import { createClient } from "@/lib/supabase/server"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Fail = { ok: false; error: string }

function isCoverType(value: unknown): value is CoverType {
  return COVER_TYPES.includes(value as CoverType)
}

/** 로그인 + 본인 곡인지 확인하고, 지금 저장된 파일 경로를 돌려줘요 */
async function authorizeOwner(trackId: string) {
  if (!UUID.test(trackId)) return { ok: false as const, error: "잘못된 요청이에요." }
  const supabase = await createClient()
  if (!supabase) return { ok: false as const, error: "아직 로그인 서버가 연결되지 않았어요." }
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return { ok: false as const, error: "로그인이 필요해요." }

  const { data: track } = await supabase
    .from("tracks")
    .select("artist_id, audio_key, cover_key")
    .eq("id", trackId)
    .maybeSingle()
  if (!track || track.artist_id !== userId) {
    return { ok: false as const, error: "내가 올린 곡만 고칠 수 있어요." }
  }
  return {
    ok: true as const,
    supabase,
    userId,
    audioKey: track.audio_key as string,
    coverKey: track.cover_key as string | null,
  }
}

/**
 * 새 커버 올릴 주소 받기. 파일 이름에 시각을 넣어서,
 * 예전 커버가 브라우저·CDN에 남아 있어도 새 커버가 바로 보이게 해요.
 */
export async function prepareCoverChange(
  trackId: string,
  coverType: string,
  coverSize: number
): Promise<Fail | { ok: true; coverKey: string; uploadUrl: string }> {
  if (!isR2Configured) return { ok: false, error: "아직 음원 저장소가 연결되지 않았어요." }
  if (!isCoverType(coverType)) {
    return { ok: false, error: "커버는 JPG, PNG, WEBP 이미지만 올릴 수 있어요." }
  }
  if (!(coverSize > 0 && coverSize <= COVER_MAX_BYTES)) {
    return { ok: false, error: "커버 이미지는 2MB까지 올릴 수 있어요." }
  }
  const auth = await authorizeOwner(trackId)
  if (!auth.ok) return auth

  const coverKey = `covers/${auth.userId}/${trackId}-${Date.now()}.${COVER_EXTENSIONS[coverType]}`
  const uploadUrl = await createUploadUrl(coverKey, coverType)
  return { ok: true, coverKey, uploadUrl }
}

export type CoverChange = { kind: "keep" } | { kind: "remove" } | { kind: "replace"; key: string }

/** 제목·장르·소개·커버 저장 */
export async function updateTrack(input: {
  trackId: string
  title: string
  description: string
  genre: string
  cover: CoverChange
}): Promise<Fail | { ok: true }> {
  const title = input.title.trim()
  const description = input.description.trim()
  if (title.length < 1 || title.length > 80) {
    return { ok: false, error: "곡 제목은 1~80자로 입력해 주세요." }
  }
  if (description.length > 1000) return { ok: false, error: "소개는 1000자까지 쓸 수 있어요." }
  if (!isGenreId(input.genre)) return { ok: false, error: "장르를 골라주세요." }

  const auth = await authorizeOwner(input.trackId)
  if (!auth.ok) return auth

  let coverKey = auth.coverKey
  if (input.cover.kind === "remove") coverKey = null
  if (input.cover.kind === "replace") {
    // 브라우저가 보낸 경로는 내 곡 커버 경로 모양일 때만 믿어요
    const pattern = new RegExp(
      `^covers/${auth.userId}/${input.trackId}(-\\d+)?\\.(jpg|png|webp)$`
    )
    if (!pattern.test(input.cover.key)) return { ok: false, error: "잘못된 커버 경로예요." }
    const info = await getObjectInfo(input.cover.key)
    if (!info || info.size > COVER_MAX_BYTES) {
      return { ok: false, error: "커버 이미지가 올라가지 않았거나 너무 커요." }
    }
    coverKey = input.cover.key
  }

  const { error } = await auth.supabase
    .from("tracks")
    .update({ title, description: description || null, genre: input.genre, cover_key: coverKey })
    .eq("id", input.trackId)
  if (error) {
    console.error("[track-manage] updateTrack", error.message)
    return { ok: false, error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." }
  }

  // 바뀐 커버라면 예전 파일은 지워요
  if (auth.coverKey && auth.coverKey !== coverKey) await deleteObjects([auth.coverKey])
  return { ok: true }
}

/** 곡 삭제. 재생 기록·좋아요·댓글·신고도 DB에서 함께 지워지고, 음원·커버 파일도 지워요 */
export async function deleteTrack(trackId: string): Promise<Fail> {
  const auth = await authorizeOwner(trackId)
  if (!auth.ok) return auth

  const { error, count } = await auth.supabase
    .from("tracks")
    .delete({ count: "exact" })
    .eq("id", trackId)
  if (error || !count) {
    console.error("[track-manage] deleteTrack", error?.message)
    return { ok: false, error: "곡을 지우지 못했어요. 잠시 후 다시 시도해 주세요." }
  }

  await deleteObjects([auth.audioKey, auth.coverKey])
  const { data: profile } = await auth.supabase
    .from("profiles")
    .select("handle")
    .eq("id", auth.userId)
    .maybeSingle()
  redirect(profile ? `/artist/${profile.handle}` : "/")
}
