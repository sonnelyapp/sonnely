"use server"

import { createClient } from "@/lib/supabase/server"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type LikeResult = { ok: true; liked: boolean } | { ok: false; error: "login" | "failed" }

/** 좋아요 누르기/취소. 본인 이름으로만 쓸 수 있게 DB 규칙(RLS)이 한 번 더 막아요 */
export async function setLike(trackId: string, liked: boolean): Promise<LikeResult> {
  if (!UUID.test(trackId)) return { ok: false, error: "failed" }
  const supabase = await createClient()
  if (!supabase) return { ok: false, error: "failed" }

  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) return { ok: false, error: "login" }

  const { error } = liked
    ? await supabase
        .from("likes")
        .upsert({ user_id: userId, track_id: trackId }, { ignoreDuplicates: true })
    : await supabase.from("likes").delete().eq("user_id", userId).eq("track_id", trackId)

  if (error) {
    console.error("[likes] setLike", error.message)
    return { ok: false, error: "failed" }
  }
  return { ok: true, liked }
}
