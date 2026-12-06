"use server"

import { createClient } from "@/lib/supabase/server"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type FollowResult =
  | { ok: true; following: boolean }
  | { ok: false; error: "login" | "self" | "failed" }

/** 팔로우/언팔로우. 본인 이름으로만 할 수 있게 DB 규칙(RLS)이 한 번 더 막아요 */
export async function setFollow(artistId: string, follow: boolean): Promise<FollowResult> {
  if (!UUID.test(artistId)) return { ok: false, error: "failed" }
  const supabase = await createClient()
  if (!supabase) return { ok: false, error: "failed" }

  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) return { ok: false, error: "login" }
  if (userId === artistId) return { ok: false, error: "self" }

  const { error } = follow
    ? await supabase
        .from("follows")
        .upsert({ follower_id: userId, following_id: artistId }, { ignoreDuplicates: true })
    : await supabase.from("follows").delete().eq("follower_id", userId).eq("following_id", artistId)

  if (error) {
    console.error("[follows] setFollow", error.message)
    return { ok: false, error: "failed" }
  }
  return { ok: true, following: follow }
}
