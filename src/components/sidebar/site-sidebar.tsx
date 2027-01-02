import { Suspense } from "react"

import { SidebarAccount } from "@/components/user-menu"

import { MyPlaylists } from "./my-playlists"
import { RecapBubble } from "./recap-bubble"
import { SideNav, SideNavView } from "./side-nav"
import { SidebarTop } from "./sidebar-top"
import { UpdateBubble } from "./update-bubble"

/**
 * 컴퓨터 화면 왼쪽 메뉴: 로고 · 검색 · 홈/신곡/라디오/차트 · 라이브러리 · 내 플레이리스트 · 맨 아래 Apple Music 연결.
 * 휴대폰(md 미만)에서는 숨기고 아래 탭을 써요. 재생 막대는 오른쪽 본문 위에 떠서 이 메뉴는 늘 화면 높이를 다 써요.
 */
export function SiteSidebar() {
  return (
    <aside className="group/sidebar sticky top-0 z-30 hidden h-dvh w-(--sidebar-w) shrink-0 p-3 pr-0 md:block">
      <div className="flex h-full flex-col rounded-3xl bg-sidebar inset-ring inset-ring-foreground/6">
      <SidebarTop />
      {/* The recap bubble stays up, so the list gets room to scroll out from under it */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-3 [scrollbar-width:thin] group-has-data-recap-bubble/sidebar:pb-40">
        <Suspense fallback={<SideNavView />}>
          <SideNav />
        </Suspense>
        {/* 지금 연 플레이리스트를 표시하려고 주소를 읽어서, 화면을 미리 만들 때는 빼 둬요 */}
        <Suspense>
          <MyPlaylists />
        </Suspense>
      </div>
      <div className="relative p-3">
        <UpdateBubble />
        <RecapBubble />
        <SidebarAccount />
      </div>
      </div>
    </aside>
  )
}
