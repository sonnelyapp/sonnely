import { Suspense } from "react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"

import { SEARCH_MAX_LENGTH, SearchBox } from "@/components/search-box"
import { TrackRow } from "@/components/track/track-row"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { timeAgo } from "@/lib/format"
import { searchArtists } from "@/lib/profiles"
import { searchTracks } from "@/lib/tracks"

export const metadata: Metadata = { title: "검색" }

function readQuery(value: string | string[] | undefined): string {
  const q = typeof value === "string" ? value : (value?.[0] ?? "")
  return q.trim().replace(/\s+/g, " ").slice(0, SEARCH_MAX_LENGTH)
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-10">
      {/* ?q= 는 요청마다 달라서 따로 불러와요 */}
      <Suspense fallback={<SearchSkeleton />}>
        {searchParams.then(({ q }) => (
          <SearchResults query={readQuery(q)} />
        ))}
      </Suspense>
    </div>
  )
}

async function loadResults(query: string) {
  const [artists, tracks] = await Promise.all([searchArtists(query), searchTracks(query)])
  await io()
  return { artists, tracks, now: Date.now() }
}

async function SearchResults({ query }: { query: string }) {
  const box = (
    // 검색어가 바뀌면 입력칸도 새 검색어로 바뀌게 key를 줘요
    <SearchBox
      key={query}
      defaultValue={query}
      autoFocus={!query}
      inputClassName="h-12 text-base pl-10"
    />
  )

  if (!query) {
    return (
      <>
        {box}
        <p className="py-16 text-center text-sm text-muted-foreground">
          곡 제목이나 아티스트 이름으로 찾아보세요.
        </p>
      </>
    )
  }

  const { artists, tracks, now } = await loadResults(query)

  return (
    <>
      {box}
      <h1 className="text-2xl font-extrabold tracking-tight">
        &lsquo;{query}&rsquo; 검색 결과
      </h1>

      {artists.length === 0 && tracks.length === 0 && (
        <p className="py-12 text-center text-sm text-muted-foreground">
          맞는 곡이나 아티스트가 없어요. 다른 검색어로 찾아보세요.
        </p>
      )}

      {artists.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">아티스트</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {artists.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/artist/${a.handle}`}
                  className="flex flex-col items-center gap-2 rounded-xl p-4 text-center transition-colors hover:bg-muted/50"
                >
                  <Avatar className="size-20">
                    {a.avatarUrl && (
                      <AvatarImage src={a.avatarUrl} alt="" referrerPolicy="no-referrer" />
                    )}
                    <AvatarFallback className="text-2xl font-bold">
                      {a.displayName.slice(0, 1)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="w-full truncate text-sm font-semibold">{a.displayName}</span>
                  <span className="w-full truncate text-xs text-muted-foreground">@{a.handle}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tracks.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">곡</h2>
          <ul className="flex flex-col">
            {tracks.map((t) => (
              <TrackRow key={t.id} track={t} queue={tracks} meta={timeAgo(t.createdAt, now)} />
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function SearchSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-label="검색 중">
      <div className="h-12 animate-pulse rounded-full bg-muted" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}
