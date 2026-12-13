import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { CollectionSkeleton } from "@/components/collection/collection-header"
import { PlaylistView } from "@/components/collection/playlist-view"
import { LibraryPlaylist } from "@/components/library/library-collection"
import { getPlaylist } from "@/lib/apple/catalog"
import { artworkUrl } from "@/lib/apple/convert"
import { NOT_FOUND_TAB_TITLE } from "@/lib/site"

/** 내 플레이리스트 아이디는 p. 로 시작해요 (Apple Music 플레이리스트는 pl.) */
const isLibraryId = (id: string) => id.startsWith("p.")

export async function generateMetadata({ params }: PageProps<"/playlist/[id]">): Promise<Metadata> {
  const { id } = await params
  if (isLibraryId(id)) return { title: "Library Playlist", robots: { index: false } }
  const { data: playlist, failed } = await getPlaylist(id)
  const a = playlist?.attributes
  if (!a) return { title: failed ? "Playlist" : NOT_FOUND_TAB_TITLE }
  const cover = artworkUrl(a.artwork?.url, 1200)
  return {
    title: a.name,
    description: a.curatorName ? `A playlist by ${a.curatorName}` : "Apple Music playlist",
    openGraph: { images: cover ? [{ url: cover, width: 1200, height: 1200 }] : undefined },
  }
}

export default function PlaylistPage({ params }: PageProps<"/playlist/[id]">) {
  return (
    <div className="mx-auto flex max-w-[100rem] flex-col gap-8 px-4 pt-6 pb-10 md:px-8 md:pt-2">
      <Suspense fallback={<CollectionSkeleton />}>
        {params.then(({ id }) =>
          isLibraryId(id) ? <LibraryPlaylist id={id} /> : <CatalogPlaylist id={id} />
        )}
      </Suspense>
    </div>
  )
}

async function CatalogPlaylist({ id }: { id: string }) {
  const { data: playlist, failed } = await getPlaylist(id)
  if (failed) return <CatalogUnavailable />
  if (!playlist) notFound()
  return <PlaylistView playlist={playlist} curator="Apple Music" />
}
