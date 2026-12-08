"use client"

import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import {
  ChartNoAxesColumn,
  Clock,
  Disc3,
  History,
  House,
  LayoutGrid,
  MicVocal,
  Music2,
  Radio,
  type LucideIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"

type Item = { label: string; href: string; icon: LucideIcon; match: (path: string, tab: string) => boolean }

const MAIN: Item[] = [
  { label: "홈", href: "/", icon: House, match: (p) => p === "/" },
  { label: "신곡", href: "/new", icon: LayoutGrid, match: (p) => p === "/new" },
  { label: "라디오", href: "/radio", icon: Radio, match: (p) => p === "/radio" },
  { label: "차트", href: "/chart", icon: ChartNoAxesColumn, match: (p) => p.startsWith("/chart") },
]

/** 보관함 안의 목록들. 휴대폰에서는 보관함 화면 위쪽 칩으로 보여요 */
const LIBRARY: Item[] = [
  { label: "최근 추가된 항목", href: "/library?tab=added", icon: Clock, match: (p, t) => p === "/library" && t === "added" },
  { label: "최근 들은 곡", href: "/library", icon: History, match: (p, t) => p === "/library" && t === "" },
  { label: "노래", href: "/library?tab=songs", icon: Music2, match: (p, t) => p === "/library" && t === "songs" },
  { label: "앨범", href: "/library?tab=albums", icon: Disc3, match: (p, t) => p === "/library" && t === "albums" },
  {
    label: "아티스트",
    href: "/library?tab=artists",
    icon: MicVocal,
    match: (p, t) => p === "/library" && t === "artists",
  },
]

/** 지금 주소에 맞춰 선택된 메뉴를 표시해요 */
export function SideNav() {
  return <SideNavView pathname={usePathname()} tab={useSearchParams().get("tab") ?? ""} />
}

/** 메뉴 모양만 그려요. 주소를 모를 때(불러오는 중)는 pathname 없이 써요 */
export function SideNavView({ pathname = "", tab = "" }: { pathname?: string; tab?: string }) {
  return (
    <nav aria-label="주요 메뉴" className="flex flex-col">
      <NavList items={MAIN} pathname={pathname} tab={tab} />
      <SideHeading>라이브러리</SideHeading>
      <NavList items={LIBRARY} pathname={pathname} tab={tab} />
    </nav>
  )
}

function NavList({ items, pathname, tab }: { items: Item[]; pathname: string; tab: string }) {
  return (
    <ul className="flex flex-col gap-px">
      {items.map(({ label, href, icon: Icon, match }) => {
        const active = match(pathname, tab)
        return (
          <li key={label}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm transition-colors",
                active
                  ? "bg-foreground font-semibold text-background"
                  : "text-foreground/85 hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className={cn("size-[18px]", !active && "text-muted-foreground")} strokeWidth={2} />
              {label}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** 왼쪽 메뉴의 작은 구역 제목 (라이브러리, 플레이리스트) */
export function SideHeading({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <h2 className={cn("px-2.5 pt-5 pb-1.5 text-xs font-semibold text-muted-foreground", className)}>
      {children}
    </h2>
  )
}
