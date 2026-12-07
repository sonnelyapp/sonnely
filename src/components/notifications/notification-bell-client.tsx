"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Bell } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { getUnreadNotificationCount } from "@/lib/notifications/actions"
import { cn } from "@/lib/utils"

/** 알림 페이지에서 모두 읽음 처리했을 때 보내는 신호 */
export const NOTIFICATIONS_READ_EVENT = "loop:notifications-read"

const POLL_MS = 60_000

/** 헤더의 종 아이콘. 1분마다, 그리고 창으로 돌아올 때 안 읽은 알림 수를 다시 확인해요 */
export function NotificationBellClient({ initialCount }: { initialCount: number }) {
  const [count, setCount] = useState(initialCount)

  useEffect(() => {
    let alive = true
    const refresh = async () => {
      if (document.visibilityState !== "visible") return
      try {
        const next = await getUnreadNotificationCount()
        if (alive) setCount(next)
      } catch {
        // 네트워크 오류는 다음 확인 때 다시 시도해요
      }
    }
    const onRead = () => setCount(0)
    const timer = setInterval(refresh, POLL_MS)
    document.addEventListener("visibilitychange", refresh)
    window.addEventListener(NOTIFICATIONS_READ_EVENT, onRead)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener("visibilitychange", refresh)
      window.removeEventListener(NOTIFICATIONS_READ_EVENT, onRead)
    }
  }, [])

  const label = count > 0 ? `알림 ${count}개 안 읽음` : "알림"

  return (
    <Link
      href="/notifications"
      aria-label={label}
      title={label}
      className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "relative")}
    >
      <Bell />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-bold text-primary-foreground tabular-nums">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  )
}
