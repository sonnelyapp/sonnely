import { Suspense } from "react"
import Link from "next/link"

import { Logo } from "@/components/logo"

import { MyPlaylists } from "./my-playlists"
import { SideNav, SideNavView } from "./side-nav"

/**
 * 컴퓨터 화면 왼쪽 메뉴: 로고, 홈·검색·차트·보관함, 내 플레이리스트.
 * 휴대폰(md 미만)에서는 숨기고 아래 탭을 써요.
 * 플레이어가 나오면 그 높이만큼 짧아져요 (--player-h).
 */
export function SiteSidebar() {
  return (
    <aside className="sticky top-0 hidden h-[calc(100dvh-var(--player-h))] w-60 shrink-0 flex-col gap-6 border-r bg-sidebar px-3 py-5 md:flex">
      {/* 컴퓨터 앱에서는 이 줄을 잡고 창을 옮겨요 (macOS는 창 버튼 아래로 내려요) */}
      <div data-drag className="desktop-traffic-inset px-3">
        <Link href="/" aria-label="Loop 홈" className="inline-flex">
          <Logo />
        </Link>
      </div>
      <Suspense fallback={<SideNavView />}>
        <SideNav />
      </Suspense>
      <MyPlaylists />
    </aside>
  )
}
