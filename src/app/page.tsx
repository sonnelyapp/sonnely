import { Suspense } from "react"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { CollectionCard, FeaturedCard } from "@/components/collection/collection-card"
import { ShelfSection } from "@/components/collection/shelf-section"
import { ForYou, RecentlyPlayed } from "@/components/library/recently-played"
import { SectionHeader } from "@/components/section-header"
import { TrackRow } from "@/components/track/track-row"
import { getCharts } from "@/lib/apple/catalog"
import { songsToTracks, toCollections } from "@/lib/apple/convert"

const HOME_SONGS = 10

export default function HomePage() {
  return (
    <div className="mx-auto flex max-w-[100rem] flex-col gap-9 px-4 pt-6 md:px-8 md:pt-2">
      <h1 className="text-[2rem] leading-tight font-extrabold tracking-tight md:text-[2.25rem]">홈</h1>
      {/* Apple ID를 연결했으면 내 추천과 최근 재생이 맨 위에 나와요 */}
      <ForYou />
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
      {playlists.length > 0 && (
        <ShelfSection title="인기 플레이리스트" size="large">
          {playlists.map((playlist) => (
            <FeaturedCard key={playlist.id} item={playlist} />
          ))}
        </ShelfSection>
      )}

      <section className="flex flex-col gap-3">
        <SectionHeader title="인기 곡" description="지금 한국에서 많이 듣는 곡" href="/chart" />
        <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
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
        <ShelfSection title="인기 앨범">
          {albums.map((album) => (
            <CollectionCard key={album.id} item={album} />
          ))}
        </ShelfSection>
      )}
    </>
  )
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-9" aria-busy="true" aria-label="불러오는 중">
      <section className="flex flex-col gap-3">
        <div className="h-7 w-40 animate-pulse rounded-md bg-muted" />
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 5 }, (_, i) => (
            <div
              key={i}
              className="aspect-[4/5] w-[62%] shrink-0 animate-pulse rounded-2xl bg-muted sm:w-[38%] lg:w-[calc((100%-3*1rem)/4)] xl:w-[calc((100%-4*1rem)/5)]"
            />
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <SectionHeader title="인기 곡" description="지금 한국에서 많이 듣는 곡" />
        <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
          {[0, 1].map((c) => (
            <div key={c} className="flex flex-col gap-2">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="h-13 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
