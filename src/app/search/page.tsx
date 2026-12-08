import { Suspense } from "react"
import type { Metadata } from "next"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { ArtistCard, CollectionCard, Shelf } from "@/components/collection/collection-card"
import { SEARCH_MAX_LENGTH, SearchBox } from "@/components/search-box"
import { TrackRow } from "@/components/track/track-row"
import { searchCatalog } from "@/lib/apple/catalog"
import { artistToSummary, songsToTracks, toCollections } from "@/lib/apple/convert"

export const metadata: Metadata = { title: "검색" }

function readQuery(value: string | string[] | undefined): string {
  const q = typeof value === "string" ? value : (value?.[0] ?? "")
  return q.trim().replace(/\s+/g, " ").slice(0, SEARCH_MAX_LENGTH)
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10">
      {/* ?q= 는 요청마다 달라서 따로 불러와요 */}
      <Suspense fallback={<SearchSkeleton />}>
        {searchParams.then(({ q }) => (
          <SearchResults query={readQuery(q)} />
        ))}
      </Suspense>
    </div>
  )
}

async function SearchResults({ query }: { query: string }) {
  const box = (
    // 검색어가 바뀌면 입력칸도 새 검색어로 바뀌게 key를 줘요
    <SearchBox
      key={query}
      defaultValue={query}
      autoFocus={!query}
      className="max-w-2xl"
      inputClassName="h-12 text-base pl-10"
    />
  )

  if (!query) {
    return (
      <>
        {box}
        <p className="py-16 text-center text-sm text-muted-foreground">
          곡, 앨범, 아티스트, 플레이리스트를 Apple Music 전체에서 찾아요.
        </p>
      </>
    )
  }

  const { data } = await searchCatalog(query)
  if (!data) {
    return (
      <>
        {box}
        <CatalogUnavailable />
      </>
    )
  }

  const r = data.results
  const tracks = songsToTracks(r.songs?.data)
  const artists = (r.artists?.data ?? []).flatMap((a) => artistToSummary(a) ?? [])
  const albums = toCollections(r.albums?.data)
  const playlists = toCollections(r.playlists?.data, "Apple Music")
  const empty = tracks.length + artists.length + albums.length + playlists.length === 0

  return (
    <>
      {box}
      <h1 className="text-2xl font-extrabold tracking-tight">&lsquo;{query}&rsquo; 검색 결과</h1>

      {empty && (
        <p className="py-12 text-center text-sm text-muted-foreground">
          맞는 결과가 없어요. 다른 검색어로 찾아보세요.
        </p>
      )}

      {tracks.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">곡</h2>
          <ul className="grid gap-x-10 lg:grid-cols-2">
            {tracks.map((t) => (
              <TrackRow key={t.id} track={t} queue={tracks} showAlbum={false} />
            ))}
          </ul>
        </section>
      )}

      {artists.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">아티스트</h2>
          <Shelf>
            {artists.map((a) => (
              <ArtistCard key={a.id} artist={a} className="snap-start" />
            ))}
          </Shelf>
        </section>
      )}

      {albums.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">앨범</h2>
          <Shelf>
            {albums.map((a) => (
              <CollectionCard key={a.id} item={a} className="snap-start" />
            ))}
          </Shelf>
        </section>
      )}

      {playlists.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">플레이리스트</h2>
          <Shelf>
            {playlists.map((p) => (
              <CollectionCard key={p.id} item={p} className="snap-start" />
            ))}
          </Shelf>
        </section>
      )}
    </>
  )
}

function SearchSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-label="검색 중">
      <div className="h-12 max-w-2xl animate-pulse rounded-full bg-muted" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}
