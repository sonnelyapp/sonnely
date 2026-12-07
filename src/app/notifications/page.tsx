import { Suspense } from "react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { Heart, MessageCircle, UserPlus } from "lucide-react"

import { MarkNotificationsRead } from "@/components/notifications/mark-read"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { buttonVariants } from "@/components/ui/button"
import { timeAgo } from "@/lib/format"
import { type Notification, fetchNotifications } from "@/lib/notifications"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "알림", robots: { index: false } }

export default function NotificationsPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">알림</h1>
      <Suspense fallback={<NotificationsSkeleton />}>
        <NotificationList />
      </Suspense>
    </div>
  )
}

async function loadNotifications() {
  const items = await fetchNotifications()
  await io()
  return { items, now: Date.now() }
}

async function NotificationList() {
  const { items, now } = await loadNotifications()

  if (items === null) {
    return (
      <Notice>
        로그인하면 팔로우·좋아요·댓글 소식을 받을 수 있어요.
        <Link href="/login?next=/notifications" className={buttonVariants({ className: "mt-4" })}>
          로그인하기
        </Link>
      </Notice>
    )
  }

  if (items.length === 0) {
    return (
      <Notice>
        아직 알림이 없어요. 누가 나를 팔로우하거나 내 곡에 좋아요·댓글을 남기면 여기에 알려 드려요.
        <Link
          href="/upload"
          className={buttonVariants({ variant: "outline", className: "mt-4 rounded-full" })}
        >
          곡 올리기
        </Link>
      </Notice>
    )
  }

  return (
    <>
      <MarkNotificationsRead hasUnread={items.some((n) => !n.read)} />
      <ul className="flex flex-col gap-1">
        {items.map((n) => (
          <NotificationItem key={n.id} n={n} now={now} />
        ))}
      </ul>
    </>
  )
}

const KIND = {
  follow: { icon: UserPlus, className: "bg-sky-500" },
  like: { icon: Heart, className: "bg-rose-500" },
  comment: { icon: MessageCircle, className: "bg-primary" },
} as const

function NotificationItem({ n, now }: { n: Notification; now: number }) {
  const href = n.kind === "follow" || !n.track ? `/artist/${n.actor.handle}` : `/track/${n.track.id}`
  const Icon = KIND[n.kind].icon
  const name = <b className="font-bold">{n.actor.name}</b>
  const title = n.track ? <b className="font-semibold">「{n.track.title}」</b> : "곡"

  return (
    <li>
      <Link
        href={href}
        className={cn(
          "flex items-start gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-muted",
          !n.read && "bg-primary/8"
        )}
      >
        <span className="relative shrink-0">
          <Avatar className="size-11">
            {n.actor.avatarUrl && (
              <AvatarImage src={n.actor.avatarUrl} alt="" referrerPolicy="no-referrer" />
            )}
            <AvatarFallback className="font-bold">{n.actor.name.slice(0, 1)}</AvatarFallback>
          </Avatar>
          <span
            className={cn(
              "absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full text-white ring-2 ring-background",
              KIND[n.kind].className
            )}
          >
            <Icon className="size-3 fill-current" aria-hidden />
          </span>
        </span>

        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-sm leading-snug">
            {n.kind === "follow" && <>{name}님이 회원님을 팔로우했어요</>}
            {n.kind === "like" && <>{name}님이 {title}을 좋아해요</>}
            {n.kind === "comment" && <>{name}님이 {title}에 댓글을 남겼어요</>}
          </span>
          {n.comment && (
            <span className="line-clamp-2 text-sm text-muted-foreground">“{n.comment}”</span>
          )}
          <span className="text-xs text-muted-foreground">{timeAgo(n.createdAt, now)}</span>
        </span>

        {!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-label="새 알림" />}
      </Link>
    </li>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
      {children}
    </div>
  )
}

function NotificationsSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="알림 불러오는 중">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  )
}
