"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChartNoAxesColumn, House, Library, Search } from "lucide-react"

import { cn } from "@/lib/utils"

const ITEMS = [
  { label: "홈", href: "/", icon: House, match: (p: string) => p === "/" },
  { label: "검색", href: "/search", icon: Search, match: (p: string) => p.startsWith("/search") },
  { label: "차트", href: "/chart/ranking", icon: ChartNoAxesColumn, match: (p: string) => p.startsWith("/chart") },
  {
    label: "보관함",
    href: "/library",
    icon: Library,
    match: (p: string) => p.startsWith("/library"),
  },
]

/** 지금 주소에 맞춰 선택된 메뉴를 표시해요 */
export function SideNav() {
  return <SideNavView pathname={usePathname()} />
}

/** 메뉴 모양만 그려요. 주소를 모를 때(불러오는 중)는 pathname 없이 써요 */
export function SideNavView({ pathname = "" }: { pathname?: string }) {
  return (
    <nav aria-label="주요 메뉴" className="flex flex-col gap-0.5">
      {ITEMS.map(({ label, href, icon: Icon, match }) => {
        const active = match(pathname)
        return (
          <Link
            key={label}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors",
              active ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
          >
            <Icon className={cn("size-[18px]", active && "text-primary")} strokeWidth={active ? 2.4 : 2} />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
