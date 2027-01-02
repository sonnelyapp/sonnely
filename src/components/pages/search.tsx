"use client"

import { PageTint } from "@/components/ambient/page-tint"
import { ArtistCard } from "@/components/collection/collection-card"
import { ShelfSection } from "@/components/collection/shelf-section"
import { SearchBox } from "@/components/search-box"
import { SearchTracks } from "@/components/search-tracks"
import { useT } from "@/lib/i18n/locale"
import type { ArtistSummary, Collection, Track } from "@/lib/types"
import { CollectionShelf, PageTitle, PulseRows } from "./page-parts"

function SearchField({ query }: { query: string }) {
  return (
    <SearchBox
      key={query}
      defaultValue={query}
      autoFocus={!query}
      className="max-w-2xl"
      inputClassName="h-13 text-base pl-11"
    />
  )
}

export function SearchIdle() {
  const t = useT()
  return (
    <>
      <PageTitle>{t.nav.search}</PageTitle>
      <SearchField query="" />
      <p className="py-16 text-center text-sm text-muted-foreground">{t.search.hint}</p>
    </>
  )
}

export function SearchResultsBody({
  query,
  tracks,
  artists,
  albums,
  playlists,
}: {
  query: string
  tracks: Track[]
  artists: ArtistSummary[]
  albums: Collection[]
  playlists: Collection[]
}) {
  const t = useT()
  const empty = tracks.length + artists.length + albums.length + playlists.length === 0
  return (
    <>
      {(tracks[0] ?? albums[0]) && (
        <PageTint hue={(tracks[0] ?? albums[0]).coverHue} src={(tracks[0] ?? albums[0]).coverUrl} faint />
      )}
      <SearchField query={query} />
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">{t.search.resultsFor(query)}</h1>

      {empty && <p className="py-12 text-center text-sm text-muted-foreground">{t.search.noResults}</p>}

      {tracks.length > 0 && <SearchTracks tracks={tracks} />}

      {artists.length > 0 && (
        <ShelfSection title={t.nav.artists} size="round">
          {artists.map((a) => (
            <ArtistCard key={a.id} artist={a} />
          ))}
        </ShelfSection>
      )}

      <CollectionShelf title={t.nav.albums} items={albums} />

      <CollectionShelf title={t.playlists.heading} items={playlists} />
    </>
  )
}

export function SearchSkeleton() {
  const t = useT()
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-label={t.search.searching}>
      <div className="h-12 max-w-2xl animate-pulse rounded-full bg-muted" />
      <PulseRows count={4} className="h-12" />
    </div>
  )
}
