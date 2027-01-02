"use client"

import Link from "next/link"

import { HistoryButtons } from "@/components/history-buttons"
import { Logo } from "@/components/logo"
import { UserMenu } from "@/components/user-menu"
import { useT } from "@/lib/i18n/locale"
import styles from "./site-header.module.css"

/**
 * 위쪽 막대.
 * - 휴대폰: 로고 + Apple Music 연결/내 메뉴
 * - 컴퓨터: 뒤로·앞으로만 (검색·메뉴·연결은 왼쪽 메뉴에 있어요)
 */
export function SiteHeader() {
  const t = useT().nav
  return (
    <header data-drag className="sticky top-0 z-40">
      <div aria-hidden className={styles.fade} />
      {/* 컴퓨터 앱에서는 오른쪽 위 창 버튼(최소화·닫기) 자리를 비워요 */}
      <div className="flex h-16 items-center gap-4 px-4 desktop-caption-inset md:px-8">
        <Link href="/" aria-label={t.sonnelyHome} className="md:hidden">
          <Logo />
        </Link>
        <HistoryButtons className="hidden md:flex" />
        <nav className="ml-auto flex items-center gap-2 md:hidden">
          <UserMenu />
        </nav>
      </div>
    </header>
  )
}
