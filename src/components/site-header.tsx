import Link from "next/link"

import { Logo } from "@/components/logo"
import { SearchBox } from "@/components/search-box"
import { UserMenu } from "@/components/user-menu"

export function SiteHeader() {
  return (
    <header data-drag className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl">
      {/* 컴퓨터 앱에서는 오른쪽 위 창 버튼(최소화·닫기) 자리를 비워요 */}
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 desktop-caption-inset">
        {/* 컴퓨터 화면에서는 로고가 왼쪽 메뉴에 있어요 */}
        <Link href="/" aria-label="Loop 홈" className="md:hidden">
          <Logo />
        </Link>

        {/* 휴대폰에서는 검색이 아래 탭에 있어요 */}
        <SearchBox className="hidden max-w-xs flex-1 sm:block md:max-w-sm" />

        <nav className="ml-auto flex items-center gap-2">
          <UserMenu />
        </nav>
      </div>
    </header>
  )
}
