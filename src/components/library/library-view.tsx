"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"

import { ConnectPrompt } from "@/components/apple/connect-prompt"
import { useAppleMusic } from "@/components/apple/apple-music-provider"
import {
  type ApiState,
  fetchAllPages,
  fetchMeResource,
  useAppleLoader,
} from "@/components/apple/use-apple-api"
import { buttonVariants } from "@/components/ui/button"
import { ArtistCard, CollectionCard } from "@/components/collection/collection-card"
import { PlayAllButton } from "@/components/track/play-all-button"
import { TrackRow } from "@/components/track/track-row"
import { artistToSummary, songsToTracks, toCollections } from "@/lib/apple/convert"
import type { AmAlbum, AmArtist, AmList, AmPlaylist, AmSong, AmStation } from "@/lib/apple/types"
import type { Collection, Track } from "@/lib/types"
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

function toTab(value: string | null): Tab {
  return TABS.some((t) => t.id === value) ? (value as Tab) : "recent"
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
  const state = useAppleLoader("recent-tracks", async (music) => {
    // 최근 들은 곡은 한 번에 30곡까지 줘요
    const songs = await fetchAllPages<AmSong>(
      music,
      "/v1/me/recent/played/tracks",
      // catalog를 붙여 보관함 곡의 카탈로그 아이디를 받아요 (재생 아이디 짝이 맞아요)
      { limit: 30, types: "songs,library-songs", include: "catalog" },
      60
    )
    return songsToTracks(songs)
  })
  return <TrackListState state={state} empty={emptyText("recent")} />
}

function LibrarySongs() {
  const state = useAppleLoader("library-songs", async (music) =>
    songsToTracks(
      await fetchAllPages<AmSong>(
        music,
        "/v1/me/library/songs",
        { limit: 100, include: "catalog" },
        MAX_ITEMS
      )
    )
  )
  return <TrackListState state={state} empty={emptyText("songs")} />
}

function LibraryPlaylists() {
  const state = useAppleLoader("library-playlists", async (music) =>
    toCollections(
      await fetchAllPages<AmPlaylist>(music, "/v1/me/library/playlists", { limit: 100 }, MAX_ITEMS),
      "내 플레이리스트"
    )
  )
  return <GridState state={state} empty={emptyText("playlists")} />
}

function LibraryAlbums() {
  const state = useAppleLoader("library-albums", async (music) => {
    const recentPage = await fetchMeResource<AmList<AmAlbum>>(music, "/v1/me/library/recently-added", {
      limit: 25,
    })
    // 최근 담은 순서로 먼저 보여주고, 나머지는 보관함 순서대로 이어 붙여요
    const recent = recentPage.data.filter((item) => item.type === "library-albums")
    const all = await fetchAllPages<AmAlbum>(music, "/v1/me/library/albums", { limit: 100 }, MAX_ITEMS)
    const seen = new Set(recent.map((a) => a.id))
    return toCollections([...recent, ...all.filter((a) => !seen.has(a.id))])
  })
  return <GridState state={state} empty={emptyText("albums")} />
}

/** 최근에 보관함에 담은 앨범·플레이리스트 (Apple은 한 번에 25개씩 줘요) */
function RecentlyAdded() {
  const state = useAppleLoader("library-recently-added", async (music) => {
    const items = await fetchAllPages<AmAlbum | AmPlaylist | AmStation>(
      music,
      "/v1/me/library/recently-added",
      { limit: 25 },
      100
    )
    return toCollections(items.filter((item): item is AmAlbum | AmPlaylist => item.type !== "stations"))
  })
  return <GridState state={state} empty={emptyText("added")} />
}

/** 보관함 아티스트. 사진과 아티스트 페이지는 카탈로그 아티스트로 이어 줘요 */
function LibraryArtists() {
  const state = useAppleLoader("library-artists", async (music) => {
    const artists = await fetchAllPages<AmArtist>(
      music,
      "/v1/me/library/artists",
      { limit: 100, include: "catalog" },
      MAX_ITEMS
    )
    return artists.flatMap((artist) => {
      const catalog = artist.relationships?.catalog?.data[0]
      return (catalog && artistToSummary(catalog)) ?? []
    })
  })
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

function TrackListState({ state, empty }: { state: ApiState<Track[]>; empty: string }) {
  if (state.status !== "done") return <Pending state={state} rows />
  const tracks = state.data
  if (tracks.length === 0) return <Empty>{empty}</Empty>
  return (
    <section className="flex flex-col gap-3">
      <PlayAllButton tracks={tracks} className="self-start" />
      <ul className="flex flex-col">
        {tracks.map((t, i) => (
          <TrackRow key={`${t.libraryId ?? t.id}-${i}`} track={t} queue={tracks} />
        ))}
      </ul>
    </section>
  )
}

function GridState({ state, empty }: { state: ApiState<Collection[]>; empty: string }) {
  if (state.status !== "done") return <Pending state={state} />
  if (state.data.length === 0) return <Empty>{empty}</Empty>
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {state.data.map((item) => (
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
