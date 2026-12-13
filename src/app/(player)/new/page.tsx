import { Suspense } from "react"
import type { Metadata } from "next"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { CollectionCard, FeaturedCard } from "@/components/collection/collection-card"
import { ShelfSection } from "@/components/collection/shelf-section"
import { SectionHeader } from "@/components/section-header"
import { TrackRow } from "@/components/track/track-row"
import { getNewReleases } from "@/lib/apple/catalog"
import { songsToTracks, toCollections } from "@/lib/apple/convert"

export const metadata: Metadata = {
  title: "New",
  description: "Apple Music 에디터가 고른 신곡과 요즘 나온 인기 곡·앨범",
}

export default function NewPage() {
  return (
    <div className="mx-auto flex max-w-[100rem] flex-col gap-9 px-4 pt-6 pb-10 md:px-8 md:pt-2">
      <h1 className="text-[2rem] leading-tight font-extrabold tracking-tight md:text-[2.25rem]">신곡</h1>
      <Suspense fallback={<NewSkeleton />}>
        <NewReleases />
      </Suspense>
    </div>
  )
}

async function NewReleases() {
  const { data } = await getNewReleases()
  if (!data) return <CatalogUnavailable />

  const playlists = toCollections(data.playlists)
  const songs = songsToTracks(data.songs)
  const albums = toCollections(data.albums)
  const half = Math.ceil(songs.length / 2)

  return (
    <>
      {playlists.length > 0 && (
        <ShelfSection title="에디터가 고른 신곡" size="large">
          {playlists.map((playlist) => (
            <FeaturedCard key={playlist.id} item={playlist} />
          ))}
        </ShelfSection>
      )}

      {songs.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeader title="요즘 나온 인기 곡" description="최근 30일 안에 나온 차트 곡" />
          <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
            {[songs.slice(0, half), songs.slice(half)].map((column, c) => (
              <ol key={c} className="flex min-w-0 flex-col">
                {column.map((track) => (
                  <TrackRow key={track.id} track={track} queue={songs} showAlbum={false} />
                ))}
              </ol>
            ))}
          </div>
        </section>
      )}

      {albums.length > 0 && (
        <ShelfSection title="새로 나온 앨범">
          {albums.map((album) => (
            <CollectionCard key={album.id} item={album} />
          ))}
        </ShelfSection>
      )}
    </>
  )
}

function NewSkeleton() {
  return (
    <div className="flex flex-col gap-9" aria-busy="true" aria-label="불러오는 중">
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 5 }, (_, i) => (
          <div
            key={i}
            className="aspect-[4/5] w-[62%] shrink-0 animate-pulse rounded-2xl bg-muted sm:w-[38%] lg:w-[calc((100%-3*1rem)/4)] xl:w-[calc((100%-4*1rem)/5)]"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-x-10 gap-y-2 lg:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-13 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    </div>
  )
}
