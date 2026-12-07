import { Suspense } from "react"
import Link from "next/link"
import { Search, Upload } from "lucide-react"

import { Logo } from "@/components/logo"
import { NotificationBell } from "@/components/notifications/notification-bell"

import { SearchBox } from "@/components/search-box"
import { buttonVariants } from "@/components/ui/button"
import { UserMenu, UserMenuSkeleton } from "@/components/user-menu"
import { cn } from "@/lib/utils"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" aria-label="Loop 홈">
          <Logo />
        </Link>

        <SearchBox className="hidden max-w-xs flex-1 sm:block" />

        <nav className="flex items-center gap-2">
          {/* 좁은 화면에서는 검색 페이지로 가는 버튼만 보여요 */}
          <Link
            href="/search"
            aria-label="검색"
            className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "sm:hidden")}
          >
            <Search />
          </Link>
          <Link
            href="/upload"
            className={cn(buttonVariants({ size: "sm" }), "gap-1.5 rounded-full px-3.5 font-semibold")}
          >
            <Upload />
            곡 올리기
          </Link>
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
