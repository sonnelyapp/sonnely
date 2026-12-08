import { Suspense } from "react"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { CollectionCard, Shelf } from "@/components/collection/collection-card"
import { RecentlyPlayed } from "@/components/library/recently-played"
import { SectionHeader } from "@/components/section-header"
import { TrackRow } from "@/components/track/track-row"
import { getCharts } from "@/lib/apple/catalog"
import { songsToTracks, toCollections } from "@/lib/apple/convert"

const HOME_SONGS = 10

export default function HomePage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 pt-8">
      <h1 className="sr-only">Loop 홈</h1>
      {/* Apple ID를 연결했으면 최근에 들은 앨범·플레이리스트가 맨 위에 나와요 */}
      <RecentlyPlayed />
      <Suspense fallback={<HomeSkeleton />}>
        <HomeCharts />
      </Suspense>
    </div>
  )
}

async function HomeCharts() {
  const { data } = await getCharts(20)
  if (!data) return <CatalogUnavailable />

  const songs = songsToTracks(data.results.songs?.[0]?.data).slice(0, HOME_SONGS)
  const albums = toCollections(data.results.albums?.[0]?.data)
  const playlists = toCollections(data.results.playlists?.[0]?.data, "Apple Music")
  const half = Math.ceil(songs.length / 2)

  return (
    <>
      <section className="flex flex-col gap-3">
        <SectionHeader title="인기 곡" description="지금 한국에서 많이 듣는 곡" href="/chart" />
        <div className="grid gap-x-10 lg:grid-cols-2">
          {[songs.slice(0, half), songs.slice(half)].map((column, c) => (
            <ol key={c} className="flex flex-col">
              {column.map((track, i) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  queue={songs}
                  rank={c * half + i + 1}
                  showAlbum={false}
                />
              ))}
            </ol>
          ))}
        </div>
      </section>

      {albums.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeader title="인기 앨범" />
          <Shelf>
            {albums.map((album) => (
              <CollectionCard key={album.id} item={album} className="snap-start" />
            ))}
          </Shelf>
        </section>
      )}

      {playlists.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeader title="인기 플레이리스트" />
          <Shelf>
            {playlists.map((playlist) => (
              <CollectionCard key={playlist.id} item={playlist} className="snap-start" />
            ))}
          </Shelf>
        </section>
      )}
    </>
  )
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true" aria-label="불러오는 중">
      <section className="flex flex-col gap-3">
        <SectionHeader title="인기 곡" description="지금 한국에서 많이 듣는 곡" />
        <div className="grid gap-x-10 lg:grid-cols-2">
          {[0, 1].map((c) => (
            <div key={c} className="flex flex-col gap-2">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="h-13 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ))}
        </div>
      </section>
      {["인기 앨범", "인기 플레이리스트"].map((title) => (
        <section key={title} className="flex flex-col gap-3">
          <SectionHeader title={title} />
          <div className="flex gap-4 overflow-hidden">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="aspect-square w-40 shrink-0 animate-pulse rounded-lg bg-muted lg:w-auto lg:flex-1" />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
