"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { NavIcon } from "@/components/nav-icon"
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
    { label: t.home, href: "/", icon: "house", active: pathname === "/" },
    { label: t.new, href: "/new", icon: "sparkle", active: pathname === "/new" },
    { label: t.radio, href: "/radio", icon: "broadcast", active: pathname === "/radio" },
    { label: t.search, href: "/search", icon: "magnifying-glass", active: pathname.startsWith("/search") },
    {
      label: t.library,
      href: "/library",
      icon: "playlist",
      active: pathname.startsWith("/library") || pathname.startsWith("/playlist/p."),
    },
  ] as const

  return (
    <nav
      aria-label={t.mainMenu}
      className="fixed inset-x-3 bottom-[max(0.6rem,env(safe-area-inset-bottom))] z-40 rounded-full bg-popover/75 px-2 shadow-lg inset-ring inset-ring-foreground/8 backdrop-blur-xl md:hidden"
    >
      <ul className="grid h-16 grid-cols-5">
        {tabs.map(({ label, href, icon, active }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                active ? "text-foreground" : "text-muted-foreground"
              )}
            >
              <NavIcon name={icon} active={active} className="size-6" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
