"use client"

import { PageTint } from "@/components/ambient/page-tint"
import { SectionHeader } from "@/components/section-header"
import { useT } from "@/lib/i18n/locale"
import type { Collection, Track } from "@/lib/types"
import { CollectionShelf, FeaturedShelf, PageTitle, PulseRows, SongColumns } from "./page-parts"

export function HomeTitle() {
  return <PageTitle>{useT().nav.home}</PageTitle>
}

export function HomeSkeleton() {
  const t = useT()
  return (
    <div className="flex flex-col gap-9" aria-busy="true" aria-label={t.collection.loading}>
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
        <SectionHeader title={t.home.popularSongs} description={t.home.popularSongsNote} />
        <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
          {[0, 1].map((c) => (
            <div key={c} className="flex flex-col gap-2">
              <PulseRows count={5} />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

export function HomeChartsBody({
  songs,
  albums,
  playlists,
}: {
  songs: Track[]
  albums: Collection[]
  playlists: Collection[]
}) {
  const t = useT()
  return (
    <>
      {playlists[0] && <PageTint hue={playlists[0].coverHue} src={playlists[0].coverUrl} faint />}
      <FeaturedShelf title={t.home.popularPlaylists} items={playlists} />

      <section className="flex flex-col gap-3">
        <SectionHeader title={t.home.popularSongs} description={t.home.popularSongsNote} href="/chart" />
        <SongColumns songs={songs} ranked />
      </section>

      <CollectionShelf title={t.home.popularAlbums} items={albums} />
    </>
  )
}
