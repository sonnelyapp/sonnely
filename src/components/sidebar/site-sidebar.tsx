import { Suspense } from "react"
import Link from "next/link"
import { Heart, Plus } from "lucide-react"

import { Logo } from "@/components/logo"
import { PlaylistCover } from "@/components/playlist/playlist-cover"
import { buttonVariants } from "@/components/ui/button"
import { fetchMyPlaylists } from "@/lib/playlists"

import { SideNav, SideNavView } from "./side-nav"

/**
 * 컴퓨터 화면 왼쪽 메뉴: 로고, 홈·검색·차트·보관함, 내 플레이리스트.
 * 휴대폰(md 미만)에서는 숨기고 아래 탭을 써요.
 * 플레이어가 나오면 그 높이만큼 짧아져요 (--player-h).
 */
export function SiteSidebar() {
  return (
    <aside className="sticky top-0 hidden h-[calc(100dvh-var(--player-h))] w-60 shrink-0 flex-col gap-6 border-r bg-sidebar px-3 py-5 md:flex">
      <Link href="/" aria-label="Loop 홈" className="px-3">
        <Logo />
      </Link>
      <Suspense fallback={<SideNavView />}>
        <SideNav />
      </Suspense>
      <Suspense fallback={<PlaylistsSkeleton />}>
        <MyPlaylists />
      </Suspense>
    </aside>
  )
}

const rowClass = "flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/60"

async function MyPlaylists() {
  const playlists = await fetchMyPlaylists()

  if (playlists === null) {
    return (
      <div className="mx-1 flex flex-col gap-3 rounded-xl bg-muted/50 p-4 text-sm">
        <p className="font-semibold">내 플레이리스트</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          로그인하면 좋아요한 곡과 플레이리스트를 여기서 바로 열 수 있어요.
        </p>
        <Link href="/login" className={buttonVariants({ size: "sm", className: "w-max rounded-full" })}>
          로그인
        </Link>
      </div>
    )
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between px-3">
        <h2 className="text-xs font-bold tracking-wide text-muted-foreground">내 플레이리스트</h2>
        <Link
          href="/library?tab=playlists"
          aria-label="새 플레이리스트 만들기"
          title="새 플레이리스트"
          className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Plus className="size-4" />
        </Link>
      </div>
      <ul className="-mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto px-1 [scrollbar-width:thin]">
        <li>
          <Link href="/library" className={rowClass}>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-primary/70 to-primary/20">
              <Heart className="size-4 fill-current text-primary-foreground" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">좋아요한 곡</span>
              <span className="block text-xs text-muted-foreground">보관함</span>
            </span>
          </Link>
        </li>
        {playlists.map((p) => (
          <li key={p.id}>
            <Link href={`/playlist/${p.id}`} className={rowClass}>
              <PlaylistCover covers={p.covers} className="size-9 rounded-md" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{p.title}</span>
                <span className="block text-xs text-muted-foreground">
                  {p.isPublic ? "" : "비공개 · "}곡 {p.trackCount}개
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function PlaylistsSkeleton() {
  return (
    <div className="flex flex-col gap-2 px-2" aria-hidden>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}
