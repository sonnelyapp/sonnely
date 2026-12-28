"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { type ReactNode, useEffect, useState } from "react"

import { ConnectPrompt } from "@/components/apple/connect-prompt"
import {
  type ApiState,
  fetchMeResource,
  loadMePages,
  useAppleProgressiveLoader,
} from "@/components/apple/use-apple-api"
import { ArtistCard, CollectionCard } from "@/components/collection/collection-card"
import { LibraryAuthExpired, LibraryLoadError } from "@/components/library/library-load-error"
import { loadLibraryPlaylists } from "@/components/library/load-library-playlists"
import {
  collectionSortKeys,
  type SortTab,
  SortMenu,
  trackSortKeys,
  useLibrarySort,
} from "@/components/library/library-sort"
import { StationCard } from "@/components/radio/station-card"
import { PlayAllButton } from "@/components/track/play-all-button"
import { TrackRow } from "@/components/track/track-row"
import { appendById } from "@/lib/append-by-id"
import { type AddedItem, artistToSummary, songsToTracks, toAddedItems, toCollections } from "@/lib/apple/convert"
import { wasRemovedFromLibrary, wasRemovedFromLibraryId } from "@/lib/apple/library"
import {
  LIBRARY_ADDED_KEY,
  LIBRARY_PLAYLISTS_KEY,
  LIBRARY_RECENT_KEY,
  LIBRARY_SONGS_KEY,
} from "@/lib/apple/me-cache"
import type { AmAlbum, AmArtist, AmList, AmPlaylist, AmSong, AmStation } from "@/lib/apple/types"
import { useT } from "@/lib/i18n/locale"
import type { ArtistSummary, Collection, Track } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "recent" | "added" | "playlists" | "albums" | "songs" | "artists"

const TAB_IDS: Tab[] = ["recent", "added", "playlists", "albums", "songs", "artists"]

function tabCopy(t: ReturnType<typeof useT>, tab: Tab) {
  switch (tab) {
    case "recent":
      return { label: t.nav.recentlyPlayed, empty: t.library.emptyRecent }
    case "added":
      return { label: t.nav.recentlyAdded, empty: t.library.emptyAdded }
    case "playlists":
      return { label: t.playlists.heading, empty: t.library.emptyPlaylists }
    case "albums":
      return { label: t.nav.albums, empty: t.library.emptyAlbums }
    case "songs":
      return { label: t.nav.songs, empty: t.library.emptySongs }
    case "artists":
      return { label: t.nav.artists, empty: t.library.emptyArtists }
  }
}

function emptyText(t: ReturnType<typeof useT>, tab: Tab): string {
  return tabCopy(t, tab).empty
}

/** 보관함은 아주 클 수 있어서 앞에서부터 이만큼만 보여줘요 */
const MAX_ITEMS = 500
/** 첫 화면용으로 작게 받고, 이어서 큰 덩어리로 받아요 */
const FIRST_PAGE = 25
const PAGE_SIZE = 100
/** DOM에 한 번에 너무 많이 그리지 않아요 */
const TRACK_RENDER_CHUNK = 80

function toTab(value: string | null): Tab {
  return TAB_IDS.includes(value as Tab) ? (value as Tab) : "recent"
}

export function LibraryView() {
  const t = useT()
  const tab = toTab(useSearchParams().get("tab"))
  const label = tabCopy(t, tab).label

  return (
    <>
      {/* 휴대폰은 "보관함" + 칩, 컴퓨터는 왼쪽 메뉴에서 고른 항목 이름이 제목이에요 */}
      <h1 className="text-[2rem] leading-tight font-extrabold tracking-tight md:text-[2.25rem]">
        <span className="md:hidden">{t.nav.library}</span>
        <span className="hidden md:inline">{label}</span>
      </h1>
      <nav
        aria-label={t.library.lists}
        className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:hidden"
      >
        {([...TAB_IDS, "stats"] as const).map((id) => (
          <Link
            key={id}
            href={id === "stats" ? "/stats" : id === "recent" ? "/library" : `/library?tab=${id}`}
            scroll={id === "stats"}
            aria-current={id === tab ? "page" : undefined}
            className={cn(
              "inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors",
              id === tab
                ? "border-foreground bg-foreground text-background"
                : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            )}
          >
            {id === "stats" ? t.nav.stats : tabCopy(t, id).label}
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
  const t = useT()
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
  return <TrackListState state={state} empty={emptyText(t, "recent")} />
}

function LibrarySongs() {
  const t = useT()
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
  return <TrackListState state={state} empty={emptyText(t, "songs")} sortTab="songs" />
}

function LibraryPlaylists() {
  const t = useT()
  const state = useAppleProgressiveLoader<Collection[]>(LIBRARY_PLAYLISTS_KEY, loadLibraryPlaylists)
  return <GridState state={state} empty={emptyText(t, "playlists")} sortTab="playlists" />
}

function LibraryAlbums() {
  const t = useT()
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
      if (!page.next || page.data.length === 0) break
      limit = PAGE_SIZE
    }
  })
  return <GridState state={state} empty={emptyText(t, "albums")} sortTab="albums" />
}

/** 최근에 보관함에 담은 앨범·플레이리스트·라디오 스테이션 (Apple은 한 번에 25개씩 줘요) */
function RecentlyAdded() {
  const t = useT()
  const state = useAppleProgressiveLoader<AddedItem[]>(LIBRARY_ADDED_KEY, (music, push) =>
    loadMePages<AmAlbum | AmPlaylist | AmStation, AddedItem[]>(music, push, {
      path: "/v1/me/library/recently-added",
      firstPageSize: 25,
      pageSize: 25,
      maxItems: 100,
      map: toAddedItems,
      merge: appendById,
      empty: [],
    })
  )
  if (state.status !== "done") return <Pending state={state} />
  // 방금 보관함에서 지운 앨범·플레이리스트는 목록을 새로 받기 전에도 바로 숨겨요
  const items = state.data.filter((entry) => entry.kind === "station" || !wasRemovedFromLibraryId(entry.id))
  if (items.length === 0) return <Empty>{emptyText(t, "added")}</Empty>
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {items.map((entry) =>
        entry.kind === "station" ? (
          <StationCard key={`station-${entry.id}`} station={entry.station} />
        ) : (
          <CollectionCard
            key={`${entry.item.kind}-${entry.id}`}
            item={
              entry.item.kind === "playlist" && !entry.item.subtitle
                ? { ...entry.item, subtitle: t.library.myPlaylist }
                : entry.item
            }
          />
        )
      )}
    </div>
  )
}

/** 보관함 아티스트. 사진과 아티스트 페이지는 카탈로그 아티스트로 이어 줘요 */
function LibraryArtists() {
  const t = useT()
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
  if (state.data.length === 0) return <Empty>{emptyText(t, "artists")}</Empty>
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
  const myPlaylist = useT().library.myPlaylist
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {items.map((item) => (
        <CollectionCard
          key={item.id}
          item={item.kind === "playlist" && !item.subtitle ? { ...item, subtitle: myPlaylist } : item}
        />
      ))}
    </div>
  )
}

function Pending({ state, rows = false }: { state: ApiState<unknown>; rows?: boolean }) {
  if (state.status === "signed-out") return <ConnectPrompt />
  if (state.status === "auth-expired") return <LibraryAuthExpired />
  if (state.status === "error") return <LibraryLoadError retry={state.retry} framed />
  return rows ? <LibrarySkeleton /> : <GridSkeleton />
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
      {children}
    </div>
  )
}

export function LibrarySkeleton() {
  const t = useT()
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label={t.library.loading}>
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
