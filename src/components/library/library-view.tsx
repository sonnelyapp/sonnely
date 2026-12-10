"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { type ReactNode, useEffect, useState } from "react"

import { ConnectPrompt } from "@/components/apple/connect-prompt"
import { useAppleMusic } from "@/components/apple/apple-music-provider"
import {
  type ApiState,
  fetchMeResource,
  loadMePages,
  useAppleProgressiveLoader,
} from "@/components/apple/use-apple-api"
import { buttonVariants } from "@/components/ui/button"
import { ArtistCard, CollectionCard } from "@/components/collection/collection-card"
import {
  collectionSortKeys,
  type SortTab,
  SortMenu,
  trackSortKeys,
  useLibrarySort,
} from "@/components/library/library-sort"
import { PlayAllButton } from "@/components/track/play-all-button"
import { TrackRow } from "@/components/track/track-row"
import { artistToSummary, songsToTracks, toCollections } from "@/lib/apple/convert"
import { wasRemovedFromLibrary, wasRemovedFromLibraryId } from "@/lib/apple/library"
import {
  LIBRARY_ADDED_KEY,
  LIBRARY_PLAYLISTS_KEY,
  LIBRARY_RECENT_KEY,
  LIBRARY_SONGS_KEY,
} from "@/lib/apple/me-cache"
import type { AmAlbum, AmArtist, AmList, AmPlaylist, AmSong, AmStation } from "@/lib/apple/types"
import type { ArtistSummary, Collection, Track } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "recent" | "added" | "playlists" | "albums" | "songs" | "artists"

/** 컴퓨터 화면에서는 왼쪽 메뉴 "라이브러리" 아래 항목, 휴대폰에서는 위쪽 칩이에요 */
const TABS: { id: Tab; label: string; empty: string }[] = [
  { id: "recent", label: "최근 들은 곡", empty: "아직 들은 곡이 없어요." },
  { id: "added", label: "최근 추가된 항목", empty: "최근에 보관함에 담은 앨범·플레이리스트가 없어요." },
  { id: "playlists", label: "플레이리스트", empty: "아직 플레이리스트가 없어요." },
  { id: "albums", label: "앨범", empty: "보관함에 담은 앨범이 없어요." },
  { id: "songs", label: "노래", empty: "보관함에 담은 노래가 없어요." },
  { id: "artists", label: "아티스트", empty: "보관함에 담은 아티스트가 없어요." },
]

function emptyText(tab: Tab): string {
  return TABS.find((t) => t.id === tab)?.empty ?? ""
}

/** 보관함은 아주 클 수 있어서 앞에서부터 이만큼만 보여줘요 */
const MAX_ITEMS = 500
/** 첫 화면용으로 작게 받고, 이어서 큰 덩어리로 받아요 */
const FIRST_PAGE = 25
const PAGE_SIZE = 100
/** DOM에 한 번에 너무 많이 그리지 않아요 */
const TRACK_RENDER_CHUNK = 80

function toTab(value: string | null): Tab {
  return TABS.some((t) => t.id === value) ? (value as Tab) : "recent"
}

function appendById<T extends { id: string }>(prev: T[], next: T[]): T[] {
  if (next.length === 0) return prev
  const seen = new Set(prev.map((item) => item.id))
  const extra = next.filter((item) => !seen.has(item.id))
  return extra.length === 0 ? prev : [...prev, ...extra]
}

export function LibraryView() {
  const tab = toTab(useSearchParams().get("tab"))
  const label = TABS.find((t) => t.id === tab)?.label

  return (
    <>
      {/* 휴대폰은 "보관함" + 칩, 컴퓨터는 왼쪽 메뉴에서 고른 항목 이름이 제목이에요 */}
      <h1 className="text-[2rem] leading-tight font-extrabold tracking-tight md:text-[2.25rem]">
        <span className="md:hidden">보관함</span>
        <span className="hidden md:inline">{label}</span>
      </h1>
      <nav
        aria-label="보관함 목록"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:hidden"
      >
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.id === "recent" ? "/library" : `/library?tab=${t.id}`}
            scroll={false}
            aria-current={t.id === tab ? "page" : undefined}
            className={cn(
              "inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors",
              t.id === tab
                ? "border-foreground bg-foreground text-background"
                : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {tab === "recent" && <RecentTracks />}
      {tab === "added" && <RecentlyAdded />}
      {tab === "artists" && <LibraryArtists />}
      {tab === "songs" && <LibrarySongs />}
      {tab === "playlists" && <LibraryPlaylists />}
      {tab === "albums" && <LibraryAlbums />}
    </>
  )
}

function RecentTracks() {
  const state = useAppleProgressiveLoader<Track[]>(LIBRARY_RECENT_KEY, (music, push) =>
    loadMePages<AmSong, Track[]>(music, push, {
      path: "/v1/me/recent/played/tracks",
      // catalog를 붙여 보관함 곡의 카탈로그 아이디를 받아요 (재생 아이디 짝이 맞아요)
      query: { types: "songs,library-songs", include: "catalog" },
      firstPageSize: 30,
      pageSize: 30,
      maxItems: 60,
      map: songsToTracks,
      merge: appendById,
      empty: [],
    })
  )
  return <TrackListState state={state} empty={emptyText("recent")} />
}

function LibrarySongs() {
  const state = useAppleProgressiveLoader<Track[]>(LIBRARY_SONGS_KEY, (music, push) =>
    loadMePages<AmSong, Track[]>(music, push, {
      path: "/v1/me/library/songs",
      // include=catalog 없이 playParams.catalogId로 재생 아이디를 맞춰요
      firstPageSize: FIRST_PAGE,
      pageSize: PAGE_SIZE,
      maxItems: MAX_ITEMS,
      map: songsToTracks,
      merge: appendById,
      empty: [],
    })
  )
  return <TrackListState state={state} empty={emptyText("songs")} sortTab="songs" />
}

function LibraryPlaylists() {
  const state = useAppleProgressiveLoader<Collection[]>(LIBRARY_PLAYLISTS_KEY, (music, push) =>
    loadMePages<AmPlaylist, Collection[]>(music, push, {
      path: "/v1/me/library/playlists",
      firstPageSize: FIRST_PAGE,
      pageSize: PAGE_SIZE,
      maxItems: MAX_ITEMS,
      map: (items) => toCollections(items, "내 플레이리스트"),
      merge: appendById,
      empty: [],
    })
  )
  return <GridState state={state} empty={emptyText("playlists")} sortTab="playlists" />
}

function LibraryAlbums() {
  const state = useAppleProgressiveLoader<Collection[]>("library-albums", async (music, push) => {
    // 최근 담은 앨범을 먼저 그리고, 나머지 보관함 앨범은 뒤에서 이어 붙여요
    const recentPage = await fetchMeResource<AmList<AmAlbum>>(music, "/v1/me/library/recently-added", {
      limit: FIRST_PAGE,
    })
    const recent = toCollections(recentPage.data.filter((item) => item.type === "library-albums"))
    const seen = new Set(recent.map((a) => a.id))
    let acc = recent
    push(acc)

    for (let offset = 0, limit = FIRST_PAGE; offset < MAX_ITEMS; ) {
      const page = await fetchMeResource<AmList<AmAlbum>>(music, "/v1/me/library/albums", {
        limit,
        offset,
      })
      const fresh = toCollections(page.data).filter((a) => !seen.has(a.id))
      if (fresh.length > 0) {
        for (const a of fresh) seen.add(a.id)
        acc = [...acc, ...fresh]
        push(acc)
      }
      offset += page.data.length
      if (!page.next || page.data.length < limit) break
      limit = PAGE_SIZE
    }
  })
  return <GridState state={state} empty={emptyText("albums")} sortTab="albums" />
}

/** 최근에 보관함에 담은 앨범·플레이리스트 (Apple은 한 번에 25개씩 줘요) */
function RecentlyAdded() {
  const state = useAppleProgressiveLoader<Collection[]>(LIBRARY_ADDED_KEY, (music, push) =>
    loadMePages<AmAlbum | AmPlaylist | AmStation, Collection[]>(music, push, {
      path: "/v1/me/library/recently-added",
      firstPageSize: 25,
      pageSize: 25,
      maxItems: 100,
      map: (items) =>
        toCollections(items.filter((item): item is AmAlbum | AmPlaylist => item.type !== "stations")),
      merge: appendById,
      empty: [],
    })
  )
  return <GridState state={state} empty={emptyText("added")} />
}

/** 보관함 아티스트. 사진과 아티스트 페이지는 카탈로그 아티스트로 이어 줘요 */
function LibraryArtists() {
  const state = useAppleProgressiveLoader<ArtistSummary[]>("library-artists", (music, push) =>
    loadMePages<AmArtist, ArtistSummary[]>(music, push, {
      path: "/v1/me/library/artists",
      query: { include: "catalog" },
      firstPageSize: FIRST_PAGE,
      pageSize: PAGE_SIZE,
      maxItems: MAX_ITEMS,
      map: (artists) =>
        artists.flatMap((artist) => {
          const catalog = artist.relationships?.catalog?.data[0]
          return (catalog && artistToSummary(catalog)) ?? []
        }),
      merge: appendById,
      empty: [],
    })
  )
  if (state.status !== "done") return <Pending state={state} />
  if (state.data.length === 0) return <Empty>{emptyText("artists")}</Empty>
  return (
    <div className="grid grid-cols-3 gap-x-5 gap-y-7 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8">
      {state.data.map((artist) => (
        <ArtistCard key={artist.id} artist={artist} />
      ))}
    </div>
  )
}

function TrackListState({ state, empty, sortTab }: { state: ApiState<Track[]>; empty: string; sortTab?: SortTab }) {
  if (state.status !== "done") return <Pending state={state} rows />
  // 방금 보관함에서 지운 곡은 목록을 새로 받기 전에도 바로 숨겨요
  const tracks = sortTab === "songs" ? state.data.filter((t) => !wasRemovedFromLibrary(t)) : state.data
  if (tracks.length === 0) return <Empty>{empty}</Empty>
  if (sortTab) return <SortedTrackList tracks={tracks} tab={sortTab} />
  return <ChunkedTrackList tracks={tracks} />
}

function SortedTrackList({ tracks, tab }: { tracks: Track[]; tab: SortTab }) {
  const { sorted, sort, options, setSort } = useLibrarySort(tab, tracks, trackSortKeys)
  return (
    <ChunkedTrackList
      tracks={sorted}
      toolbar={<SortMenu value={sort} options={options} onChange={setSort} className="-mr-3 ml-auto" />}
    />
  )
}

/** 긴 목록은 앞부분만 먼저 그리고 프레임마다 이어 붙여요 */
function ChunkedTrackList({ tracks, toolbar }: { tracks: Track[]; toolbar?: ReactNode }) {
  const [cap, setCap] = useState(TRACK_RENDER_CHUNK)

  useEffect(() => {
    if (cap >= tracks.length) return
    const id = window.requestAnimationFrame(() => {
      setCap((n) => Math.min(n + TRACK_RENDER_CHUNK, tracks.length))
    })
    return () => window.cancelAnimationFrame(id)
  }, [cap, tracks.length])

  const visible = tracks.slice(0, Math.min(cap, tracks.length))
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <PlayAllButton tracks={tracks} />
        {toolbar}
      </div>
      <ul className="flex flex-col">
        {visible.map((t, i) => (
          <TrackRow key={`${t.libraryId ?? t.id}-${i}`} track={t} queue={tracks} position={i} />
        ))}
      </ul>
    </section>
  )
}

function GridState({ state, empty, sortTab }: { state: ApiState<Collection[]>; empty: string; sortTab?: SortTab }) {
  if (state.status !== "done") return <Pending state={state} />
  // 방금 보관함에서 지운 앨범·플레이리스트는 목록을 새로 받기 전에도 바로 숨겨요
  const items = state.data.filter((c) => !wasRemovedFromLibraryId(c.id))
  if (items.length === 0) return <Empty>{empty}</Empty>
  if (sortTab) return <SortedGrid items={items} tab={sortTab} />
  return <CollectionGrid items={items} />
}

function SortedGrid({ items, tab }: { items: Collection[]; tab: SortTab }) {
  const { sorted, sort, options, setSort } = useLibrarySort(tab, items, collectionSortKeys)
  return (
    <section className="flex flex-col gap-3">
      <SortMenu value={sort} options={options} onChange={setSort} className="-mr-3 self-end" />
      <CollectionGrid items={sorted} />
    </section>
  )
}

function CollectionGrid({ items }: { items: Collection[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {items.map((item) => (
        <CollectionCard key={item.id} item={item} />
      ))}
    </div>
  )
}

function Pending({ state, rows = false }: { state: ApiState<unknown>; rows?: boolean }) {
  if (state.status === "signed-out") return <ConnectPrompt />
  if (state.status === "auth-expired") {
    return (
      <ConnectPrompt
        title="Apple Music 연결이 끊겼어요"
        description="다시 연결하면 보관함을 불러올 수 있어요."
      />
    )
  }
  if (state.status === "error") return <LibraryLoadError retry={state.retry} />
  return rows ? <LibrarySkeleton /> : <GridSkeleton />
}

function LibraryLoadError({ retry }: { retry: () => void }) {
  const { reconnect } = useAppleMusic()
  return (
    <Empty>
      <p>보관함을 불러오지 못했어요. 연결이 깨졌거나 Apple Music이 잠시 응답하지 않을 수 있어요.</p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={retry} className={buttonVariants({ size: "sm", className: "rounded-full" })}>
          다시 시도
        </button>
        <button
          type="button"
          onClick={() => void reconnect()}
          className={buttonVariants({ size: "sm", variant: "outline", className: "rounded-full" })}
        >
          다시 연결
        </button>
      </div>
    </Empty>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
      {children}
    </div>
  )
}

export function LibrarySkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="보관함 불러오는 중">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6" aria-busy="true">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="aspect-square animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}
