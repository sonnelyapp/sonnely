import Link from "next/link"

import { cn } from "@/lib/utils"

const TABS = [
  { id: "profile", label: "프로필", href: "/settings/profile" },
  { id: "artist", label: "아티스트", href: "/settings/artist" },
  { id: "app", label: "앱", href: "/settings/app" },
] as const

/** 설정 화면 위쪽 탭: 프로필 / 아티스트 / 앱 */
export function SettingsTabs({ active }: { active: (typeof TABS)[number]["id"] }) {
  return (
    <nav aria-label="설정 메뉴" className="flex gap-2">
      {TABS.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === active ? "page" : undefined}
          className={cn(
            "inline-flex h-9 items-center rounded-full border px-4 text-sm font-semibold transition-colors",
            tab.id === active
              ? "border-foreground bg-foreground text-background"
              : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}
