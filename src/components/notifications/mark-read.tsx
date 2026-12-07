"use client"

import { useEffect } from "react"

import { markAllNotificationsRead } from "@/lib/notifications/actions"
import { NOTIFICATIONS_READ_EVENT } from "./notification-bell-client"

/**
 * 알림 페이지를 열면 모두 읽음으로 바꿔요.
 * 화면의 "새 알림" 표시는 그대로 두고, 헤더 종 아이콘의 숫자만 없애요.
 */
export function MarkNotificationsRead({ hasUnread }: { hasUnread: boolean }) {
  useEffect(() => {
    if (!hasUnread) return
    markAllNotificationsRead().then((r) => {
      if (r.ok) window.dispatchEvent(new Event(NOTIFICATIONS_READ_EVENT))
    })
  }, [hasUnread])
  return null
}
