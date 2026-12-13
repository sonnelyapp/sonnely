import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { ArtistBody, ArtistSkeleton } from "@/components/player-page-ui"
import { getArtist } from "@/lib/apple/catalog"
import { artworkUrl, plainText, songsToTracks, toCollections } from "@/lib/apple/convert"
import { NOT_FOUND_TAB_TITLE } from "@/lib/site"

export async function generateMetadata({ params }: PageProps<"/artist/[id]">): Promise<Metadata> {
  const { id } = await params
  const { data: artist, failed } = await getArtist(id)
  const a = artist?.attributes
  if (!a) return { title: failed ? "Artist" : NOT_FOUND_TAB_TITLE }
  const image = artworkUrl(a.artwork?.url, 1200)
  return {
    title: a.name,
    description: `Top songs and albums by ${a.name}`,
    openGraph: { images: image ? [{ url: image, width: 1200, height: 1200 }] : undefined },
  }
}

export default function ArtistPage({ params }: PageProps<"/artist/[id]">) {
  return (
    <div className="mx-auto flex max-w-[100rem] flex-col gap-10 px-4 pt-6 pb-10 md:px-8 md:pt-2">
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
    <ArtistBody
      name={a.name}
      genre={a.genreNames?.[0]}
      about={about}
      image={image}
      topSongs={topSongs}
      latest={latest}
      albums={albums}
      singles={singles}
    />
  )
}
