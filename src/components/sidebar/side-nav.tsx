"use client"

import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"

import { NavIcon, type NavIconName } from "@/components/nav-icon"
import { type Dictionary, useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"

type Item = {
  /** 사전 nav 의 이름 */
  label: keyof Dictionary["nav"]
  href: string
  icon: NavIconName
  match: (path: string, tab: string) => boolean
}

const MAIN: Item[] = [
  { label: "home", href: "/", icon: "house", match: (p) => p === "/" },
  { label: "new", href: "/new", icon: "sparkle", match: (p) => p === "/new" },
  { label: "radio", href: "/radio", icon: "broadcast", match: (p) => p === "/radio" },
  { label: "charts", href: "/chart", icon: "chart-bar", match: (p) => p.startsWith("/chart") },
]

/** 보관함 안의 목록들. 휴대폰에서는 보관함 화면 위쪽 칩으로 보여요 */
const LIBRARY: Item[] = [
  { label: "recentlyAdded", href: "/library?tab=added", icon: "clock", match: (p, t) => p === "/library" && t === "added" },
  { label: "recentlyPlayed", href: "/library", icon: "clock-counter-clockwise", match: (p, t) => p === "/library" && t === "" },
  { label: "songs", href: "/library?tab=songs", icon: "music-note", match: (p, t) => p === "/library" && t === "songs" },
  { label: "albums", href: "/library?tab=albums", icon: "vinyl-record", match: (p, t) => p === "/library" && t === "albums" },
  {
    label: "artists",
    href: "/library?tab=artists",
    icon: "microphone-stage",
    match: (p, t) => p === "/library" && t === "artists",
  },
]

/** 지금 주소에 맞춰 선택된 메뉴를 표시해요 */
export function SideNav() {
  return <SideNavView pathname={usePathname()} tab={useSearchParams().get("tab") ?? ""} />
}

/** 메뉴 모양만 그려요. 주소를 모를 때(불러오는 중)는 pathname 없이 써요 */
export function SideNavView({ pathname = "", tab = "" }: { pathname?: string; tab?: string }) {
  const t = useT().nav
  return (
    <nav aria-label={t.mainMenu} className="flex flex-col">
      <NavList items={MAIN} pathname={pathname} tab={tab} />
      <SideHeading>{t.libraryHeading}</SideHeading>
      <NavList items={LIBRARY} pathname={pathname} tab={tab} />
    </nav>
  )
}

function NavList({ items, pathname, tab }: { items: Item[]; pathname: string; tab: string }) {
  const t = useT().nav
  return (
    <ul className="flex flex-col gap-px">
      {items.map(({ label, href, icon, match }) => {
        const active = match(pathname, tab)
        return (
          <li key={label}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={sideItemClass(active)}
            >
              <NavIcon name={icon} active={active} className={active ? undefined : "text-muted-foreground"} />
              {t[label]}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** One line of the menu, for pages and playlists */
export const sideItemClass = (active: boolean) =>
  cn(
    "flex h-10 items-center gap-3 rounded-full px-3 text-sm transition-colors",
    active ? "bg-foreground/12 font-semibold" : "text-foreground/85 hover:bg-foreground/6 hover:text-foreground"
  )

/** 왼쪽 메뉴의 작은 구역 제목 (라이브러리, 플레이리스트) */
export function SideHeading({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <h2 className={cn("px-3 pt-5 pb-1.5 text-xs font-semibold text-muted-foreground", className)}>
      {children}
    </h2>
  )
}
