"use server"

import { createClient } from "@/lib/supabase/server"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ACTIONS = ["hide", "dismiss", "restore"] as const
export type ModerationAction = (typeof ACTIONS)[number]

/** 곡 숨기기 / 문제 없음 / 다시 공개. 운영자인지는 DB 함수가 확인해요 */
export async function moderateTrack(
  trackId: string,
  action: ModerationAction
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID.test(trackId) || !ACTIONS.includes(action)) {
    return { ok: false, error: "잘못된 요청이에요." }
  }
  const supabase = await createClient()
  if (!supabase) return { ok: false, error: "아직 로그인 서버가 연결되지 않았어요." }

  const { error } = await supabase.rpc("admin_moderate_track", {
    p_track_id: trackId,
    p_action: action,
  })
  if (error) {
    if (error.code === "42501") return { ok: false, error: "운영자만 할 수 있어요." }
    console.error("[admin] admin_moderate_track", error.message)
    return { ok: false, error: "처리하지 못했어요. 잠시 후 다시 시도해 주세요." }
  }
  return { ok: true }
}
