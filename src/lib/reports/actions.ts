"use server"

import { createClient } from "@/lib/supabase/server"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const REASONS = ["copyright", "spam", "offensive", "other"] as const
export type ReportReason = (typeof REASONS)[number]

export type ReportResult = { ok: true } | { ok: false; error: string }

/** 곡 신고. 같은 곡은 한 사람당 1번 (DB unique 규칙) */
export async function reportTrack(
  trackId: string,
  reason: string,
  rawDetail: string
): Promise<ReportResult> {
  const detail = rawDetail.trim()
  if (!UUID.test(trackId)) return { ok: false, error: "잘못된 요청이에요." }
  if (!REASONS.includes(reason as ReportReason)) {
    return { ok: false, error: "신고 이유를 골라주세요." }
  }
  if (detail.length > 500) return { ok: false, error: "설명은 500자까지 쓸 수 있어요." }

  const supabase = await createClient()
  if (!supabase) return { ok: false, error: "아직 로그인 서버가 연결되지 않았어요." }
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return { ok: false, error: "로그인이 필요해요." }

  const { data: track } = await supabase
    .from("tracks")
    .select("artist_id")
    .eq("id", trackId)
    .maybeSingle()
  if (!track) return { ok: false, error: "곡을 찾을 수 없어요." }
  if (track.artist_id === userId) return { ok: false, error: "내 곡은 신고할 수 없어요." }

  const { error } = await supabase.from("reports").insert({
    track_id: trackId,
    reporter_id: userId,
    reason,
    detail: detail || null,
  })
  if (error) {
    if (error.code === "23505") return { ok: false, error: "이미 신고한 곡이에요. 확인 중이에요." }
    console.error("[reports] reportTrack", error.message)
    return { ok: false, error: "신고를 접수하지 못했어요. 잠시 후 다시 시도해 주세요." }
  }
  return { ok: true }
}
