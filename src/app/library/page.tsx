import { Suspense } from "react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"

import { NewPlaylistButton } from "@/components/playlist/new-playlist-button"
import { PlaylistCard, PlaylistGrid } from "@/components/playlist/playlist-card"
import { PlayAllButton } from "@/components/track/play-all-button"
import { TrackRow } from "@/components/track/track-row"
import { buttonVariants } from "@/components/ui/button"
import { timeAgo } from "@/lib/format"
import { fetchLikedTracks, fetchRecentPlays } from "@/lib/library"
import { fetchMyPlaylists } from "@/lib/playlists"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "보관함", robots: { index: false } }

type Tab = "liked" | "recent" | "playlists"

const TABS: Record<Tab, { label: string; href: string; hint: string; empty: string }> = {
  liked: {
    label: "좋아요한 곡",
    href: "/library",
    hint: "최근에 좋아요를 누른 곡부터",
    empty: "아직 좋아요한 곡이 없어요. 마음에 드는 곡에 하트를 눌러 보세요.",
  },
  recent: {
    label: "최근 들은 곡",
    href: "/library?tab=recent",
    hint: "다른 사람 곡을 들으면 여기에 남아요",
    empty: "아직 들은 곡이 없어요. 차트에서 새로운 곡을 들어 보세요.",
  },
  playlists: {
    label: "플레이리스트",
    href: "/library?tab=playlists",
    hint: "최근에 고친 순서",
    empty: "아직 플레이리스트가 없어요. 새로 만들거나 곡 페이지의 \"담기\"로 시작해 보세요.",
  },
}

function toTab(value: string | string[] | undefined): Tab {
  return value === "recent" || value === "playlists" ? value : "liked"
}

export default function LibraryPage({ searchParams }: PageProps<"/library">) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">보관함</h1>
      <Suspense fallback={<LibrarySkeleton />}>
        {searchParams.then(({ tab }) => {
          const t = toTab(tab)
          return t === "playlists" ? <PlaylistsContent /> : <LibraryContent tab={t} />
        })}
      </Suspense>
    </div>
  )
}

async function loadLibrary(tab: Exclude<Tab, "playlists">) {
  const items = tab === "liked" ? await fetchLikedTracks() : await fetchRecentPlays()
  await io()
  return { items, now: Date.now() }
}

function LoginNotice({ href }: { href: string }) {
  return (
    <Notice>
      로그인하면 좋아요한 곡, 최근 들은 곡, 플레이리스트를 모아 볼 수 있어요.
      <Link href={`/login?next=${encodeURIComponent(href)}`} className={buttonVariants({ className: "mt-4" })}>
        로그인하기
      </Link>
    </Notice>
  )
}

async function PlaylistsContent() {
  const playlists = await fetchMyPlaylists()
  const info = TABS.playlists
  if (playlists === null) return <LoginNotice href={info.href} />

  return (
    <>
      <LibraryTabs active="playlists" />
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {playlists.length > 0 ? `플레이리스트 ${playlists.length}개 · ${info.hint}` : info.empty}
          </p>
          <NewPlaylistButton />
        </div>
        {playlists.length > 0 && (
          <PlaylistGrid>
            {playlists.map((p) => (
              <li key={p.id}>
                <PlaylistCard playlist={p} />
              </li>
            ))}
          </PlaylistGrid>
        )}
      </section>
    </>
  )
}

async function LibraryContent({ tab }: { tab: Exclude<Tab, "playlists"> }) {
  const { items, now } = await loadLibrary(tab)
  const info = TABS[tab]

  if (items === null) return <LoginNotice href={info.href} />

  const tracks = items.map((i) => i.track)

  return (
    <>
      <LibraryTabs active={tab} />
      {items.length === 0 ? (
        <Notice>
          {info.empty}
          <Link href="/" className={buttonVariants({ variant: "outline", className: "mt-4 rounded-full" })}>
            차트 보러 가기
          </Link>
        </Notice>
      ) : (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              곡 {items.length}개 · {info.hint}
            </p>
            <PlayAllButton tracks={tracks} />
          </div>
          <ul className="flex flex-col">
            {items.map(({ track, at }) => (
              <TrackRow key={track.id} track={track} queue={tracks} meta={timeAgo(at, now)} />
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function LibraryTabs({ active }: { active: Tab }) {
  return (
    <nav aria-label="보관함 목록" className="flex gap-2">
      {(Object.keys(TABS) as Tab[]).map((tab) => (
        <Link
          key={tab}
          href={TABS[tab].href}
          scroll={false}
          aria-current={tab === active ? "page" : undefined}
          className={cn(
            "inline-flex h-9 items-center rounded-full border px-4 text-sm font-semibold transition-colors",
            tab === active
              ? "border-foreground bg-foreground text-background"
              : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
          )}
        >
          {TABS[tab].label}
        </Link>
      ))}
    </nav>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
      {children}
    </div>
  )
}

function LibrarySkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="보관함 불러오는 중">
      <div className="flex gap-2">
        <div className="h-9 w-28 animate-pulse rounded-full bg-muted" />
        <div className="h-9 w-28 animate-pulse rounded-full bg-muted" />
      </div>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}
