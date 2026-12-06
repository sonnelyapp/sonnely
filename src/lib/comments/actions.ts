"use server"

import { COMMENT_COLUMNS, type Comment, type CommentRow, toComment } from "@/lib/comments"
import { COMMENT_MAX_LENGTH } from "@/lib/comment-limits"
import { createClient } from "@/lib/supabase/server"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** 1분에 쓸 수 있는 댓글 수 (도배 방지) */
const COMMENTS_PER_MINUTE = 5

type Fail = { ok: false; error: string }

export async function addComment(
  trackId: string,
  rawBody: string
): Promise<Fail | { ok: true; comment: Comment }> {
  const body = rawBody.trim()
  if (!UUID.test(trackId)) return { ok: false, error: "잘못된 요청이에요." }
  if (body.length < 1) return { ok: false, error: "댓글 내용을 입력해 주세요." }
  if (body.length > COMMENT_MAX_LENGTH) {
    return { ok: false, error: `댓글은 ${COMMENT_MAX_LENGTH}자까지 쓸 수 있어요.` }
  }

  const supabase = await createClient()
  if (!supabase) return { ok: false, error: "아직 로그인 서버가 연결되지 않았어요." }
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return { ok: false, error: "로그인이 필요해요." }

  const since = new Date(Date.now() - 60_000).toISOString()
  const { count } = await supabase
    .from("comments")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since)
  if ((count ?? 0) >= COMMENTS_PER_MINUTE) {
    return { ok: false, error: "댓글을 너무 빨리 쓰고 있어요. 잠시 후 다시 써주세요." }
  }

  const { data, error } = await supabase
    .from("comments")
    .insert({ track_id: trackId, user_id: userId, body })
    .select(COMMENT_COLUMNS)
    .single()
  if (error || !data) {
    console.error("[comments] addComment", error?.message)
    return { ok: false, error: "댓글을 저장하지 못했어요. 잠시 후 다시 시도해 주세요." }
  }
  return { ok: true, comment: toComment(data as unknown as CommentRow) }
}

/** 내 댓글 지우기. 남의 댓글은 DB 규칙(RLS)이 막아요 */
export async function deleteComment(commentId: string): Promise<Fail | { ok: true }> {
  if (!UUID.test(commentId)) return { ok: false, error: "잘못된 요청이에요." }
  const supabase = await createClient()
  if (!supabase) return { ok: false, error: "아직 로그인 서버가 연결되지 않았어요." }

  const { error, count } = await supabase
    .from("comments")
    .delete({ count: "exact" })
    .eq("id", commentId)
  if (error || !count) return { ok: false, error: "댓글을 지우지 못했어요." }
  return { ok: true }
}
