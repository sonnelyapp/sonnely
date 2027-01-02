"use client"

import { CoverBackdrop } from "@/components/ambient/cover-backdrop"
import { CollectionCard } from "@/components/collection/collection-card"
import { SectionHeader } from "@/components/section-header"
import { PlayAllButton } from "@/components/track/play-all-button"
import { TrackRow } from "@/components/track/track-row"
import { useT } from "@/lib/i18n/locale"
import type { Collection, Track } from "@/lib/types"
import { CollectionShelf, PulseRows } from "./page-parts"

export function ArtistSkeleton() {
  const t = useT()
  return (
    <div className="flex flex-col gap-10" aria-busy="true" aria-label={t.collection.loading}>
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-end">
        <div className="size-44 animate-pulse rounded-full bg-muted sm:size-52" />
        <div className="flex flex-col gap-3">
          <div className="h-4 w-24 animate-pulse rounded bg-muted" />
          <div className="h-12 w-64 animate-pulse rounded bg-muted" />
        </div>
      </div>
      <PulseRows count={6} className="h-12" />
    </div>
  )
}

export function ArtistBody({
  name,
  genre,
  about,
  image,
  topSongs,
  latest,
  albums,
  singles,
}: {
  name: string
  genre?: string
  about?: string
  image?: string
  topSongs: Track[]
  latest?: Collection
  albums: Collection[]
  singles: Collection[]
}) {
  const t = useT()
  return (
    <>
      <section className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:gap-9 sm:text-left">
        <CoverBackdrop hue={0} src={image} />
        <div className="relative size-44 shrink-0 overflow-hidden rounded-full bg-muted shadow-2xl shadow-black/35 sm:size-52 lg:size-64">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- Apple 이미지 서버에서 크기를 골라 바로 받아요
            <img src={image} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-6xl font-bold text-muted-foreground">
              {name.slice(0, 1)}
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-sm font-semibold text-foreground/70">
            {t.artist.label}
            {genre ? ` · ${genre}` : ""}
          </p>
          <h1 className="text-4xl leading-[1.05] font-extrabold tracking-[-0.04em] text-balance break-words sm:text-5xl lg:text-7xl">{name}</h1>
          {about && <p className="line-clamp-2 max-w-2xl text-sm text-foreground/80">{about}</p>}
          {topSongs.length > 0 && <PlayAllButton tracks={topSongs} className="mt-2 self-center sm:self-start" />}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        {latest && (
          <section className="flex flex-col gap-3">
            <SectionHeader title={t.artist.latest} />
            <CollectionCard item={latest} showYear className="max-w-64" />
          </section>
        )}
        {topSongs.length > 0 && (
          <section className="flex flex-col gap-3">
            <SectionHeader title={t.artist.topSongs} />
            <ol className="grid grid-cols-1 gap-x-8 xl:grid-cols-2">
              {topSongs.map((track) => (
                <TrackRow key={track.id} track={track} queue={topSongs} showAlbum={false} />
              ))}
            </ol>
          </section>
        )}
      </div>

      <CollectionShelf title={t.artist.albums} items={albums} showYear />

      <CollectionShelf title={t.artist.singles} items={singles} showYear />
    </>
  )
}
