import "server-only"

import { createClient } from "./supabase/server"

export type Comment = {
  id: string
  body: string
  createdAt: string
  author: { id: string; handle: string; name: string; avatarUrl: string | null }
}

export type CommentRow = {
  id: string
  body: string
  created_at: string
  author: { id: string; handle: string; display_name: string; avatar_url: string | null } | null
}

export const COMMENT_COLUMNS = `
  id, body, created_at,
  author:profiles!comments_user_id_fkey ( id, handle, display_name, avatar_url )
`

export function toComment(row: CommentRow): Comment {
  return {
    id: row.id,
    body: row.body,
    createdAt: row.created_at,
    author: {
      id: row.author?.id ?? "",
      handle: row.author?.handle ?? "",
      name: row.author?.display_name ?? "알 수 없음",
      avatarUrl: row.author?.avatar_url ?? null,
    },
  }
}

/** 곡의 최근 댓글 (최신순) */
export async function fetchComments(trackId: string, limit = 100): Promise<Comment[]> {
  const supabase = await createClient()
  if (!supabase) return []
  const { data, error } = await supabase
    .from("comments")
    .select(COMMENT_COLUMNS)
    .eq("track_id", trackId)
    .order("created_at", { ascending: false })
    .limit(limit)
  if (error) {
    console.error("[comments] fetchComments", error.message)
    return []
  }
  return (data as unknown as CommentRow[]).map(toComment)
}
