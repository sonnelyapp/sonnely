"use server"

import { fetchUnreadCount } from "@/lib/notifications"
import { createClient } from "@/lib/supabase/server"

/** 내 알림을 모두 읽음으로 표시해요. 본인 알림만 바뀌게 DB 규칙(RLS)이 막아요 */
export async function markAllNotificationsRead(): Promise<{ ok: boolean }> {
  const supabase = await createClient()
  if (!supabase) return { ok: false }
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) return { ok: false }

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("read_at", null)
  if (error) {
    console.error("[notifications] markAllRead", error.message)
    return { ok: false }
  }
  return { ok: true }
}

/** 헤더 종 아이콘이 주기적으로 안 읽은 알림 수를 확인할 때 써요 */
export async function getUnreadNotificationCount(): Promise<number> {
  return fetchUnreadCount()
}
