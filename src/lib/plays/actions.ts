"use server"

import { createClient } from "@/lib/supabase/server"

export type PlayKind = "start" | "listen30" | "complete"

const KINDS: PlayKind[] = ["start", "listen30", "complete"]
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * 재생 기록. 로그인 여부, 본인 곡 여부, 하루 1번, 실제 들은 시간은 DB 함수가 확인해요.
 * 실패해도 재생에는 영향이 없도록 결과를 돌려주지 않아요.
 */
export async function recordPlay(trackId: string, kind: PlayKind): Promise<void> {
  if (!UUID.test(trackId) || !KINDS.includes(kind)) return
  const supabase = await createClient()
  if (!supabase) return

  const { data } = await supabase.auth.getClaims()
  if (!data?.claims?.sub) return

  const { error } = await supabase.rpc("record_play", { p_track_id: trackId, p_kind: kind })
  if (error) console.error("[plays] recordPlay", error.message)
}
