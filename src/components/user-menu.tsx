"use client"

import Link from "next/link"
import { ChevronsUpDown, Library, LogOut, PartyPopper, Settings } from "lucide-react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { AppleMusicMark } from "@/components/apple/apple-music-mark"
import { buttonVariants } from "@/components/ui/button"
import { UserMenuPopover } from "@/components/user-menu-popover"
import { useT } from "@/lib/i18n/locale"
import { useRecapOffer } from "@/lib/recap/use-recap"

const itemClass =
  "flex h-9 w-full items-center gap-2.5 rounded-xl px-2.5 text-sm hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"

/** 휴대폰 헤더 오른쪽: 연결했으면 내 메뉴, 아니면 Apple Music 연결 버튼 (컴퓨터 화면은 왼쪽 메뉴 아래) */
export function UserMenu() {
  const { status, authorized, connect } = useAppleMusic()
  const t = useT().account
  const menuId = "user-menu"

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
            {t.connect}
          </button>
        )}
        <SettingsLink />
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        popoverTarget={menuId}
        className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 hover:bg-muted"
        aria-label={t.menu}
      >
        <ConnectedBadge />
        <span className="text-sm font-medium">{t.connected}</span>
      </button>
      <UserMenuPopover id={menuId}>
        <AccountMenuItems />
      </UserMenuPopover>
    </>
  )
}

/** 컴퓨터 화면 왼쪽 메뉴 맨 아래: Apple Music 연결 상태 */
export function SidebarAccount() {
  const { status, authorized, connect } = useAppleMusic()
  const t = useT().account
  const menuId = "sidebar-account-menu"

  if (status === "loading") return <div className="h-11 animate-pulse rounded-full bg-muted" aria-hidden />

  if (!authorized) {
    return (
      <div className="flex items-center gap-1">
        {status === "ready" ? (
          <button
            type="button"
            onClick={() => void connect()}
            className={buttonVariants({ size: "sm", className: "h-10 flex-1 gap-1.5 rounded-full" })}
          >
            <AppleMusicMark className="size-4" />
            {t.connect}
          </button>
        ) : (
          <p className="flex-1 px-2 text-xs leading-relaxed text-muted-foreground">{t.preparing}</p>
        )}
        <SettingsLink />
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        popoverTarget={menuId}
        className="flex w-full items-center gap-3 rounded-full p-1.5 pr-3.5 text-left transition-colors hover:bg-muted"
        aria-label={t.menu}
      >
        <ConnectedBadge />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold">Apple Music</span>
          <span className="truncate text-xs text-muted-foreground">{t.connected}</span>
        </span>
        <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden />
      </button>
      <UserMenuPopover id={menuId} className="bottom-20 left-6">
        <AccountMenuItems />
      </UserMenuPopover>
    </>
  )
}

function ConnectedBadge() {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-background">
      <AppleMusicMark className="size-4" />
    </span>
  )
}

function SettingsLink() {
  const label = useT().account.settings
  return (
    <Link
      href="/settings"
      aria-label={label}
      title={label}
      className={buttonVariants({ variant: "ghost", size: "icon", className: "shrink-0 rounded-full" })}
    >
      <Settings />
    </Link>
  )
}

function AccountMenuItems() {
  const { disconnect } = useAppleMusic()
  const { account: t, recap } = useT()
  const offer = useRecapOffer()
  return (
    <>
      <div className="flex flex-col px-2.5 py-2">
        <span className="text-sm font-semibold">{t.connectedTitle}</span>
        <span className="text-xs text-muted-foreground">{t.connectedNote}</span>
      </div>
      <div className="my-1 h-px bg-border" />
      {offer && (
        <Link href="/recap" className={itemClass}>
          <PartyPopper />
          {recap.title(offer.year)}
          {offer.unopened && <span aria-hidden className="ml-auto size-1.5 rounded-full bg-foreground" />}
        </Link>
      )}
      <Link href="/library" className={itemClass}>
        <Library />
        {t.library}
      </Link>
      <Link href="/settings" className={itemClass}>
        <Settings />
        {t.settings}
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
        {t.disconnect}
      </button>
    </>
  )
}
