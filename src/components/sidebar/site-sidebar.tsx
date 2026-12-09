import { Suspense } from "react"
import Link from "next/link"

import { Logo } from "@/components/logo"
import { SearchBox } from "@/components/search-box"
import { SidebarAccount } from "@/components/user-menu"

import { MyPlaylists } from "./my-playlists"
import { SideNav, SideNavView } from "./side-nav"

/**
 * 컴퓨터 화면 왼쪽 메뉴: 로고 · 검색 · 홈/신곡/라디오/차트 · 라이브러리 · 내 플레이리스트 · 맨 아래 Apple Music 연결.
 * 휴대폰(md 미만)에서는 숨기고 아래 탭을 써요. 재생 막대는 오른쪽 본문 위에 떠서 이 메뉴는 늘 화면 높이를 다 써요.
 */
export function SiteSidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-sidebar md:flex">
      {/* 컴퓨터 앱에서는 이 줄을 잡고 창을 옮겨요 (macOS는 창 버튼 아래로 내려요) */}
      <div data-drag className="desktop-traffic-inset flex min-h-16 items-center px-5">
        <Link href="/" aria-label="Sonnely 홈" className="inline-flex">
          <Logo />
        </Link>
      </div>
      <div className="px-3 pb-3">
        <SearchBox placeholder="검색" inputClassName="h-9 rounded-lg" panelClassName="w-80" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-3 [scrollbar-width:thin]">
        <Suspense fallback={<SideNavView />}>
          <SideNav />
        </Suspense>
        {/* 지금 연 플레이리스트를 표시하려고 주소를 읽어서, 화면을 미리 만들 때는 빼 둬요 */}
        <Suspense>
          <MyPlaylists />
        </Suspense>
      </div>
      <div className="border-t p-3">
        <SidebarAccount />
      </div>
    </aside>
  )
}
