"use client"

import Link from "next/link"

import { CollectionCard, FeaturedCard, ArtistCard } from "@/components/collection/collection-card"
import { ShelfSection } from "@/components/collection/shelf-section"
import { SearchBox } from "@/components/search-box"
import { SearchTracks } from "@/components/search-tracks"
import { SectionHeader } from "@/components/section-header"
import { PlayAllButton } from "@/components/track/play-all-button"
import { TrackRow } from "@/components/track/track-row"
import { StationCard } from "@/components/radio/station-card"
import { buttonVariants } from "@/components/ui/button"
import { useT } from "@/lib/i18n/locale"
import type { ArtistSummary, Collection, Station, Track } from "@/lib/types"

const HOME_TITLE = "text-[2rem] leading-tight font-extrabold tracking-tight md:text-[2.25rem]"

/** 홈 맨 위 제목 */
export function HomeTitle() {
  return <h1 className={HOME_TITLE}>{useT().nav.home}</h1>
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
  const half = Math.ceil(songs.length / 2)
  return (
    <>
      {playlists.length > 0 && (
        <ShelfSection title={t.home.popularPlaylists} size="large">
          {playlists.map((playlist) => (
            <FeaturedCard key={playlist.id} item={playlist} />
          ))}
        </ShelfSection>
      )}

      <section className="flex flex-col gap-3">
        <SectionHeader title={t.home.popularSongs} description={t.home.popularSongsNote} href="/chart" />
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
        <ShelfSection title={t.home.popularAlbums}>
          {albums.map((album) => (
            <CollectionCard key={album.id} item={album} />
          ))}
        </ShelfSection>
      )}
    </>
  )
}

export function ChartHeading({ size }: { size: number }) {
  const t = useT().chart
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-3xl font-extrabold tracking-tight">{t.title}</h1>
      <p className="text-sm text-muted-foreground">{t.subtitle(size)}</p>
    </div>
  )
}

export function ChartSkeleton() {
  const t = useT()
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label={t.collection.loading}>
      <div className="mb-4 h-10 w-28 animate-pulse rounded-full bg-muted" />
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="h-13 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}

export function ChartBody({ tracks }: { tracks: Track[] }) {
  return (
    <>
      <PlayAllButton tracks={tracks} className="self-start" />
      <ol className="flex flex-col">
        {tracks.map((track, i) => (
          <TrackRow key={track.id} track={track} queue={tracks} rank={i + 1} />
        ))}
      </ol>
    </>
  )
}

export function NewTitle() {
  return <h1 className={HOME_TITLE}>{useT().new.title}</h1>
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
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-13 animate-pulse rounded-lg bg-muted" />
        ))}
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
  const half = Math.ceil(songs.length / 2)
  return (
    <>
      {playlists.length > 0 && (
        <ShelfSection title={t.new.editorPicks} size="large">
          {playlists.map((playlist) => (
            <FeaturedCard key={playlist.id} item={playlist} />
          ))}
        </ShelfSection>
      )}

      {songs.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeader title={t.new.recentHits} description={t.new.recentHitsNote} />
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
        <ShelfSection title={t.new.newAlbums}>
          {albums.map((album) => (
            <CollectionCard key={album.id} item={album} />
          ))}
        </ShelfSection>
      )}
    </>
  )
}

export function RadioHeading() {
  const t = useT().radio
  return (
    <div className="flex flex-col gap-1">
      <h1 className={HOME_TITLE}>{t.title}</h1>
      <p className="text-sm text-muted-foreground">{t.connectNote}</p>
    </div>
  )
}

export function RadioSkeleton() {
  const t = useT()
  return (
    <div className="flex flex-col gap-9" aria-busy="true" aria-label={t.collection.loading}>
      {[0, 1].map((row) => (
        <div key={row} className="flex flex-col gap-3">
          <div className="h-7 w-40 animate-pulse rounded-md bg-muted" />
          <div className="flex gap-4 overflow-hidden">
            {Array.from({ length: 6 }, (_, i) => (
              <div
                key={i}
                className="aspect-square w-[42%] shrink-0 animate-pulse rounded-lg bg-muted sm:w-[28%] lg:w-[calc((100%-4*1rem)/5)] xl:w-[calc((100%-5*1rem)/6)]"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function RadioShelves({
  live,
  korean,
  genres,
}: {
  live: Station[]
  korean: Station[]
  genres: { title: string; stations: Station[] }[]
}) {
  const t = useT().radio
  const shelves = [
    { title: t.live, stations: live },
    { title: t.korean, stations: korean },
    ...genres,
  ]
  return shelves
    .filter((shelf) => shelf.title && shelf.stations.length > 0)
    .map((shelf) => (
      <ShelfSection key={shelf.title} title={shelf.title}>
        {shelf.stations.map((station) => (
          <StationCard key={station.id} station={station} />
        ))}
      </ShelfSection>
    ))
}

function SearchField({ query }: { query: string }) {
  return (
    <SearchBox
      key={query}
      defaultValue={query}
      autoFocus={!query}
      className="max-w-2xl"
      inputClassName="h-12 text-base pl-10"
    />
  )
}

export function SearchIdle() {
  const t = useT()
  return (
    <>
      <h1 className={HOME_TITLE}>{t.nav.search}</h1>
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
      <SearchField query={query} />
      <h1 className="text-2xl font-extrabold tracking-tight">{t.search.resultsFor(query)}</h1>

      {empty && <p className="py-12 text-center text-sm text-muted-foreground">{t.search.noResults}</p>}

      {tracks.length > 0 && <SearchTracks tracks={tracks} />}

      {artists.length > 0 && (
        <ShelfSection title={t.nav.artists} size="round">
          {artists.map((a) => (
            <ArtistCard key={a.id} artist={a} />
          ))}
        </ShelfSection>
      )}

      {albums.length > 0 && (
        <ShelfSection title={t.nav.albums}>
          {albums.map((a) => (
            <CollectionCard key={a.id} item={a} />
          ))}
        </ShelfSection>
      )}

      {playlists.length > 0 && (
        <ShelfSection title={t.playlists.heading}>
          {playlists.map((p) => (
            <CollectionCard key={p.id} item={p} />
          ))}
        </ShelfSection>
      )}
    </>
  )
}

export function SearchSkeleton() {
  const t = useT()
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-label={t.search.searching}>
      <div className="h-12 max-w-2xl animate-pulse rounded-full bg-muted" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}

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
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
      ))}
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
      <section className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-end sm:text-left">
        <div className="relative size-44 shrink-0 overflow-hidden rounded-full bg-muted shadow-2xl shadow-black/25 sm:size-52">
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
          <p className="text-sm font-semibold text-muted-foreground">
            {t.artist.label}
            {genre ? ` · ${genre}` : ""}
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight break-words sm:text-5xl">{name}</h1>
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

      {albums.length > 0 && (
        <ShelfSection title={t.artist.albums}>
          {albums.map((album) => (
            <CollectionCard key={album.id} item={album} showYear />
          ))}
        </ShelfSection>
      )}

      {singles.length > 0 && (
        <ShelfSection title={t.artist.singles}>
          {singles.map((single) => (
            <CollectionCard key={single.id} item={single} showYear />
          ))}
        </ShelfSection>
      )}
    </>
  )
}

/** 없는 페이지 본문. 탭 제목은 영어로 둬요 */
export function NotFoundBody() {
  const t = useT().errors
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
      <p className="text-5xl font-extrabold text-primary">404</p>
      <h1 className="text-2xl font-bold">{t.notFoundTitle}</h1>
      <p className="text-sm text-muted-foreground">{t.notFoundNote}</p>
      <Link href="/" className={buttonVariants({ className: "mt-3" })}>
        {t.goHome}
      </Link>
    </div>
  )
}
