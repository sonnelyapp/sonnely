import { fetchUnreadCount } from "@/lib/notifications"
import { getCurrentUser } from "@/lib/supabase/server"
import { NotificationBellClient } from "./notification-bell-client"

/** 로그인했을 때만 헤더에 종 아이콘을 보여줘요 */
export async function NotificationBell() {
  const user = await getCurrentUser()
  if (!user) return null
  const count = await fetchUnreadCount()
  return <NotificationBellClient initialCount={count} />
}
