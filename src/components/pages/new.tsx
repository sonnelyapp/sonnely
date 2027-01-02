"use client"

import { PageTint } from "@/components/ambient/page-tint"
import { SectionHeader } from "@/components/section-header"
import { useT } from "@/lib/i18n/locale"
import type { Collection, Track } from "@/lib/types"
import { CollectionShelf, FeaturedShelf, PageTitle, PulseRows, SongColumns } from "./page-parts"

export function NewTitle() {
  return <PageTitle>{useT().new.title}</PageTitle>
}

export function NewSkeleton() {
  const t = useT()
  return (
    <div className="flex flex-col gap-9" aria-busy="true" aria-label={t.collection.loading}>
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 5 }, (_, i) => (
          <div
            key={i}
            className="aspect-[4/5] w-[62%] shrink-0 animate-pulse rounded-2xl bg-muted sm:w-[38%] lg:w-[calc((100%-3*1rem)/4)] xl:w-[calc((100%-4*1rem)/5)]"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-x-10 gap-y-2 lg:grid-cols-2">
        <PulseRows count={6} />
      </div>
    </div>
  )
}

export function NewBody({
  playlists,
  songs,
  albums,
}: {
  playlists: Collection[]
  songs: Track[]
  albums: Collection[]
}) {
  const t = useT()
  return (
    <>
      {playlists[0] && <PageTint hue={playlists[0].coverHue} src={playlists[0].coverUrl} faint />}
      <FeaturedShelf title={t.new.editorPicks} items={playlists} />

      {songs.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeader title={t.new.recentHits} description={t.new.recentHitsNote} />
          <SongColumns songs={songs} />
        </section>
      )}

      <CollectionShelf title={t.new.newAlbums} items={albums} />
    </>
  )
}
