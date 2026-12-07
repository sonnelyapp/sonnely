import { Suspense } from "react"
import Link from "next/link"

import { Logo } from "@/components/logo"
import { NotificationBell } from "@/components/notifications/notification-bell"
import { SearchBox } from "@/components/search-box"
import { UserMenu, UserMenuSkeleton } from "@/components/user-menu"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" aria-label="Loop 홈">
          <Logo />
        </Link>

        <SearchBox className="hidden max-w-xs flex-1 sm:block" />

        {/* 휴대폰에서는 검색이 아래 탭에 있어요 */}
        <nav className="flex items-center gap-2">
          {/* 로그인 상태는 요청(쿠키)마다 달라서 따로 불러와요 */}
          <Suspense fallback={null}>
            <NotificationBell />
          </Suspense>
          <Suspense fallback={<UserMenuSkeleton />}>
            <UserMenu />
          </Suspense>
        </nav>
      </div>
    </header>
  )
}
