import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { CollectionCard, Shelf } from "@/components/collection/collection-card"
import { SectionHeader } from "@/components/section-header"
import { PlayAllButton } from "@/components/track/play-all-button"
import { TrackRow } from "@/components/track/track-row"
import { getArtist } from "@/lib/apple/catalog"
import { artworkUrl, plainText, songsToTracks, toCollections } from "@/lib/apple/convert"

export async function generateMetadata({ params }: PageProps<"/artist/[id]">): Promise<Metadata> {
  const { id } = await params
  const { data: artist } = await getArtist(id)
  const a = artist?.attributes
  if (!a) return { title: "아티스트" }
  const image = artworkUrl(a.artwork?.url, 1200)
  return {
    title: a.name,
    description: `${a.name}의 인기 곡과 앨범`,
    openGraph: { images: image ? [{ url: image, width: 1200, height: 1200 }] : undefined },
  }
}

export default function ArtistPage({ params }: PageProps<"/artist/[id]">) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-10">
      <Suspense fallback={<ArtistSkeleton />}>
        {params.then(({ id }) => (
          <ArtistDetail id={id} />
        ))}
      </Suspense>
    </div>
  )
}

async function ArtistDetail({ id }: { id: string }) {
  const { data: artist, failed } = await getArtist(id)
  if (failed) return <CatalogUnavailable />
  const a = artist?.attributes
  if (!artist || !a) notFound()

  const views = artist.views ?? {}
  // 인기 곡에는 아티스트 아이디가 빠져 있을 때가 있어서 이 아티스트로 채워요
  const topSongs = songsToTracks(views["top-songs"]?.data).map((t) =>
    t.artistName === a.name ? { ...t, artistId: t.artistId ?? artist.id } : t
  )
  const latest = toCollections(views["latest-release"]?.data)[0]
  const albums = toCollections(views["full-albums"]?.data)
  const singles = toCollections(views.singles?.data)
  const image = artworkUrl(a.artwork?.url, 600)
  const about = plainText(a.editorialNotes?.short ?? a.editorialNotes?.standard)

  return (
    <>
      <section className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-end sm:text-left">
        <div className="relative size-44 shrink-0 overflow-hidden rounded-full bg-muted shadow-2xl shadow-black/25 sm:size-52">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- Apple 이미지 서버에서 크기를 골라 바로 받아요
            <img src={image} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-6xl font-bold text-muted-foreground">
              {a.name.slice(0, 1)}
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-sm font-semibold text-muted-foreground">
            아티스트{a.genreNames?.[0] ? ` · ${a.genreNames[0]}` : ""}
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight break-words sm:text-5xl">{a.name}</h1>
          {about && <p className="line-clamp-2 max-w-2xl text-sm text-foreground/80">{about}</p>}
          {topSongs.length > 0 && <PlayAllButton tracks={topSongs} className="mt-2 self-center sm:self-start" />}
        </div>
      </section>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        {latest && (
          <section className="flex flex-col gap-3">
            <SectionHeader title="최신 발매" />
            <CollectionCard item={latest} showYear className="max-w-64" />
          </section>
        )}
        {topSongs.length > 0 && (
          <section className="flex flex-col gap-3">
            <SectionHeader title="인기 곡" />
            <ol className="grid gap-x-8 xl:grid-cols-2">
              {topSongs.map((t) => (
                <TrackRow key={t.id} track={t} queue={topSongs} showAlbum={false} />
              ))}
            </ol>
          </section>
        )}
      </div>

      {albums.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeader title="앨범" />
          <Shelf>
            {albums.map((album) => (
              <CollectionCard key={album.id} item={album} showYear className="snap-start" />
            ))}
          </Shelf>
        </section>
      )}

      {singles.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeader title="싱글 및 EP" />
          <Shelf>
            {singles.map((single) => (
              <CollectionCard key={single.id} item={single} showYear className="snap-start" />
            ))}
          </Shelf>
        </section>
      )}
    </>
  )
}

function ArtistSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true" aria-label="불러오는 중">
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
