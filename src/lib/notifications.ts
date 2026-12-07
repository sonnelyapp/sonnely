import "server-only"

import { createClient } from "./supabase/server"

export type NotificationKind = "follow" | "like" | "comment"

export type Notification = {
  id: string
  kind: NotificationKind
  createdAt: string
  read: boolean
  actor: { handle: string; name: string; avatarUrl?: string }
  /** 좋아요·댓글 알림의 곡 (곡이 지워졌으면 없음) */
  track?: { id: string; title: string }
  /** 댓글 알림의 댓글 내용 */
  comment?: string
}

type Row = {
  id: string
  kind: NotificationKind
  created_at: string
  read_at: string | null
  actor: { handle: string; display_name: string; avatar_url: string | null } | null
  track: { id: string; title: string } | null
  comment: { body: string } | null
}

/** 안 읽은 알림 수. 로그인하지 않았으면 0 */
export async function fetchUnreadCount(): Promise<number> {
  const supabase = await createClient()
  if (!supabase) return 0
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims?.sub) return 0

  // 본인 알림만 보이게 DB 규칙(RLS)이 걸러줘요
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null)
  if (error) {
    console.error("[notifications] fetchUnreadCount", error.message)
    return 0
  }
  return count ?? 0
}

/** 최근 알림 50개. 로그인하지 않았으면 null */
export async function fetchNotifications(limit = 50): Promise<Notification[] | null> {
  const supabase = await createClient()
  if (!supabase) return null
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims?.sub) return null

  const { data, error } = await supabase
    .from("notifications")
    .select(
      `id, kind, created_at, read_at,
       actor:profiles!notifications_actor_id_fkey ( handle, display_name, avatar_url ),
       track:tracks ( id, title ),
       comment:comments ( body )`
    )
    .order("created_at", { ascending: false })
    .limit(limit)
  if (error) {
    console.error("[notifications] fetchNotifications", error.message)
    return []
  }

  return (data as unknown as Row[]).flatMap((r) =>
    r.actor
      ? [
          {
            id: r.id,
            kind: r.kind,
            createdAt: r.created_at,
            read: r.read_at !== null,
            actor: {
              handle: r.actor.handle,
              name: r.actor.display_name,
              avatarUrl: r.actor.avatar_url ?? undefined,
            },
            track: r.track ?? undefined,
            comment: r.comment?.body,
          },
        ]
      : []
  )
}
