import { Suspense } from "react"
import Link from "next/link"
import { Repeat2, Search, Upload } from "lucide-react"

import { SearchBox } from "@/components/search-box"
import { buttonVariants } from "@/components/ui/button"
import { UserMenu, UserMenuSkeleton } from "@/components/user-menu"
import { cn } from "@/lib/utils"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2" aria-label="Loop 홈">
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Repeat2 className="size-4" strokeWidth={2.5} />
          </span>
          <span className="text-lg font-extrabold tracking-tight">loop</span>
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
          <Link href="/upload" className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}>
            <Upload />
            업로드
          </Link>
          {/* 로그인 상태는 요청(쿠키)마다 달라서 따로 불러와요 */}
          <Suspense fallback={<UserMenuSkeleton />}>
            <UserMenu />
          </Suspense>
        </nav>
      </div>
    </header>
  )
}
