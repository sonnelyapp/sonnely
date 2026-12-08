import { Suspense } from "react"

import { BottomTabsNav, BottomTabsView } from "./bottom-tabs-nav"

/** 휴대폰 화면 아래 탭: 홈 · 신곡 · 차트 · 검색 · 보관함 (넓은 화면에서는 숨겨요) */
export function BottomTabs() {
  return (
    <>
      {/* 탭 높이만큼 페이지 아래에 자리를 만들어서 마지막 내용이 가리지 않게 해요 */}
      <div className="h-[var(--tabbar-h)] md:hidden" aria-hidden />
      <Suspense fallback={<BottomTabsView />}>
        <BottomTabsNav />
      </Suspense>
    </>
  )
}
