"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { House, LayoutGrid, Library, Radio, Search } from "lucide-react"

import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"

/** 지금 주소에 맞춰 선택된 탭을 표시해요 */
export function BottomTabsNav() {
  return <BottomTabsView pathname={usePathname()} />
}

/** 탭 모양만 그려요. 주소를 모를 때(불러오는 중)는 pathname 없이 써요 */
export function BottomTabsView({ pathname = "" }: { pathname?: string }) {
  const t = useT().nav
  const tabs = [
    { label: t.home, href: "/", icon: House, active: pathname === "/" },
    { label: t.new, href: "/new", icon: LayoutGrid, active: pathname === "/new" },
    { label: t.radio, href: "/radio", icon: Radio, active: pathname === "/radio" },
    { label: t.search, href: "/search", icon: Search, active: pathname.startsWith("/search") },
    {
      label: t.library,
      href: "/library",
      icon: Library,
      active: pathname.startsWith("/library") || pathname.startsWith("/playlist/p."),
    },
  ]

  return (
    <nav
      aria-label={t.mainMenu}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <ul className="grid h-16 grid-cols-5">
        {tabs.map(({ label, href, icon: Icon, active }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                active ? "text-foreground" : "text-muted-foreground"
              )}
            >
              <Icon className={cn("size-[22px]", active && "text-primary")} strokeWidth={active ? 2.4 : 2} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
