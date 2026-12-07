import Link from "next/link"
import { BadgeCheck, Library, LogOut, Settings, Upload, User } from "lucide-react"

import { signOut } from "@/app/login/actions"
import { ThemePicker } from "@/components/theme/theme-picker"
import { UserMenuPopover } from "@/components/user-menu-popover"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { buttonVariants } from "@/components/ui/button"
import { getCurrentUser } from "@/lib/supabase/server"

const MENU_ID = "user-menu"
const itemClass =
  "flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"

/** 헤더 오른쪽: 로그인했으면 프로필 메뉴, 아니면 로그인 버튼 */
export async function UserMenu() {
  const user = await getCurrentUser()

  if (!user) {
    return (
      <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
        로그인
      </Link>
    )
  }

  return (
    <>
      <button
        type="button"
        popoverTarget={MENU_ID}
        className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-muted"
        aria-label="내 메뉴"
      >
        <Avatar className="size-7">
          {/* 구글 프로필 사진은 다른 사이트에서 불러올 때 referrer를 보내면 막힐 수 있어요 */}
          {user.avatarUrl && (
            <AvatarImage src={user.avatarUrl} alt="" referrerPolicy="no-referrer" />
          )}
          <AvatarFallback className="text-xs">{user.displayName.slice(0, 1)}</AvatarFallback>
        </Avatar>
        <span className="hidden max-w-28 truncate text-sm font-medium sm:inline">
          {user.displayName}
        </span>
      </button>

      <UserMenuPopover id={MENU_ID}>
        <div className="flex flex-col px-2.5 py-2">
          <span className="truncate text-sm font-semibold">{user.displayName}</span>
          <span className="truncate text-xs text-muted-foreground">@{user.handle}</span>
        </div>
        <div className="my-1 h-px bg-border" />
        <Link href={`/artist/${user.handle}`} className={itemClass}>
          <User />내 정보
        </Link>
        <Link href="/library" className={itemClass}>
          <Library />
          보관함
        </Link>
        {/* 곡 올리기는 아티스트로 등록한 사람에게만 보여요 */}
        {user.isArtist ? (
          <Link href="/upload" className={itemClass}>
            <Upload />곡 올리기
          </Link>
        ) : (
          <Link href="/settings/artist" className={itemClass}>
            <BadgeCheck />
            아티스트 등록
          </Link>
        )}
        <Link href="/settings/profile" className={itemClass}>
          <Settings />
          설정
        </Link>
        <div className="px-2.5 pt-2 pb-1">
          <span className="mb-1.5 block text-xs font-medium text-muted-foreground">화면 모드</span>
          <ThemePicker size="compact" />
        </div>
        <div className="my-1 h-px bg-border" />
        <form action={signOut}>
          <button type="submit" className={itemClass}>
            <LogOut />
            로그아웃
          </button>
        </form>
      </UserMenuPopover>
    </>
  )
}

export function UserMenuSkeleton() {
  return <div className="h-7 w-16 animate-pulse rounded-lg bg-muted" aria-hidden />
}
