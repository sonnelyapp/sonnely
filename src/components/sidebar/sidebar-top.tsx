"use client"

import Link from "next/link"

import { Logo } from "@/components/logo"
import { SearchBox } from "@/components/search-box"
import { useT } from "@/lib/i18n/locale"

/** 왼쪽 메뉴 맨 위: 로고(홈으로)와 검색 칸. 문구가 말을 따라야 해서 클라이언트에서 그려요 */
export function SidebarTop() {
  const t = useT().nav
  return (
    <>
      {/* 컴퓨터 앱에서는 이 줄을 잡고 창을 옮겨요 (macOS는 창 버튼 아래로 내려요) */}
      <div data-drag className="desktop-traffic-inset flex min-h-16 items-center px-5">
        <Link href="/" aria-label={t.sonnelyHome} className="inline-flex">
          <Logo />
        </Link>
      </div>
      <div className="px-3 pb-3">
        <SearchBox placeholder={t.search} inputClassName="h-9 rounded-lg" panelClassName="w-80" />
      </div>
    </>
  )
}
