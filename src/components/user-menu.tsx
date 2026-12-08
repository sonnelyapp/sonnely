"use client"

import Link from "next/link"
import { Library, LogOut, Settings } from "lucide-react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { AppleMusicMark } from "@/components/apple/apple-music-mark"
import { buttonVariants } from "@/components/ui/button"
import { UserMenuPopover } from "@/components/user-menu-popover"

const MENU_ID = "user-menu"
const itemClass =
  "flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"

/** 헤더 오른쪽: 연결했으면 내 메뉴, 아니면 Apple Music 연결 버튼 */
export function UserMenu() {
  const { status, authorized, connect, disconnect } = useAppleMusic()

  if (status === "loading") {
    return <div className="h-8 w-24 animate-pulse rounded-full bg-muted" aria-hidden />
  }

  if (!authorized) {
    return (
      <div className="flex items-center gap-1">
        {status === "ready" && (
          <button
            type="button"
            onClick={() => void connect()}
            className={buttonVariants({ size: "sm", className: "gap-1.5 rounded-full" })}
          >
            <AppleMusicMark className="size-4" />
            Apple Music 연결
          </button>
        )}
        <Link
          href="/settings"
          aria-label="설정"
          title="설정"
          className={buttonVariants({ variant: "ghost", size: "icon", className: "rounded-full" })}
        >
          <Settings />
        </Link>
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        popoverTarget={MENU_ID}
        className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 hover:bg-muted"
        aria-label="내 메뉴"
      >
        <span className="grid size-7 place-items-center rounded-full bg-foreground text-background">
          <AppleMusicMark className="size-4" />
        </span>
        <span className="hidden text-sm font-medium sm:inline">연결됨</span>
      </button>

      <UserMenuPopover id={MENU_ID}>
        <div className="flex flex-col px-2.5 py-2">
          <span className="text-sm font-semibold">Apple Music 연결됨</span>
          <span className="text-xs text-muted-foreground">내 보관함과 전곡 듣기를 쓸 수 있어요</span>
        </div>
        <div className="my-1 h-px bg-border" />
        <Link href="/library" className={itemClass}>
          <Library />
          보관함
        </Link>
        <Link href="/settings" className={itemClass}>
          <Settings />
          설정
        </Link>
        <div className="my-1 h-px bg-border" />
        <button
          type="button"
          className={itemClass}
          onClick={(e) => {
            e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover()
            void disconnect()
          }}
        >
          <LogOut />
          연결 해제
        </button>
      </UserMenuPopover>
    </>
  )
}
