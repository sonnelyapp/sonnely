import Link from "next/link"
import { LogOut } from "lucide-react"

import { signOut } from "@/app/login/actions"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button, buttonVariants } from "@/components/ui/button"
import { getCurrentUser } from "@/lib/supabase/server"

/** 헤더 오른쪽: 로그인했으면 프로필과 로그아웃, 아니면 로그인 버튼 */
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
    <div className="flex items-center gap-1">
      <Link
        href={`/artist/${user.handle}`}
        className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-muted"
        title="내 프로필"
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
      </Link>
      <form action={signOut}>
        <Button type="submit" variant="ghost" size="icon-sm" aria-label="로그아웃">
          <LogOut />
        </Button>
      </form>
    </div>
  )
}

export function UserMenuSkeleton() {
  return <div className="h-7 w-16 animate-pulse rounded-lg bg-muted" aria-hidden />
}
