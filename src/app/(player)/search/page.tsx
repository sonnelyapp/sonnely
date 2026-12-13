import { Suspense } from "react"
import type { Metadata } from "next"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { SearchIdle, SearchResultsBody, SearchSkeleton } from "@/components/player-page-ui"
import { SearchBox } from "@/components/search-box"
import { searchCatalog } from "@/lib/apple/catalog"
import { artistToSummary, songsToTracks, toCollections } from "@/lib/apple/convert"
import { SEARCH_MAX_LENGTH } from "@/lib/search"

export const metadata: Metadata = {
  title: "Search",
  description: "Search the full Apple Music catalog for songs, albums, artists, and playlists",
}

function readQuery(value: string | string[] | undefined): string {
  const q = typeof value === "string" ? value : (value?.[0] ?? "")
  return q.trim().replace(/\s+/g, " ").slice(0, SEARCH_MAX_LENGTH)
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="mx-auto flex max-w-[100rem] flex-col gap-8 px-4 pt-6 pb-10 md:px-8 md:pt-2">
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
  if (!query) return <SearchIdle />

  const { data } = await searchCatalog(query)
  if (!data) {
    return (
      <>
        <SearchBox
          key={query}
          defaultValue={query}
          autoFocus={!query}
          className="max-w-2xl"
          inputClassName="h-12 text-base pl-10"
        />
        <CatalogUnavailable />
      </>
    )
  }

  const r = data.results
  return (
    <SearchResultsBody
      query={query}
      tracks={songsToTracks(r.songs?.data)}
      artists={(r.artists?.data ?? []).flatMap((a) => artistToSummary(a) ?? [])}
      albums={toCollections(r.albums?.data)}
      playlists={toCollections(r.playlists?.data, "Apple Music")}
    />
  )
}
