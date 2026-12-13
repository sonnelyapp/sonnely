import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { AlbumView } from "@/components/collection/album-view"
import { CollectionSkeleton } from "@/components/collection/collection-header"
import { LibraryAlbum } from "@/components/library/library-collection"
import { getAlbum } from "@/lib/apple/catalog"
import { artworkUrl } from "@/lib/apple/convert"
import { NOT_FOUND_TAB_TITLE } from "@/lib/site"

/** 보관함 앨범 아이디는 l. 로 시작해요. 내 Apple ID로만 볼 수 있어서 브라우저에서 불러와요 */
const isLibraryId = (id: string) => id.startsWith("l.")

export async function generateMetadata({ params }: PageProps<"/album/[id]">): Promise<Metadata> {
  const { id } = await params
  if (isLibraryId(id)) return { title: "Library Album", robots: { index: false } }
  const { data: album, failed } = await getAlbum(id)
  const a = album?.attributes
  if (!a) return { title: failed ? "Album" : NOT_FOUND_TAB_TITLE }
  const cover = artworkUrl(a.artwork?.url, 1200)
  return {
    title: `${a.name} - ${a.artistName}`,
    description: `${a.artistName}의 앨범 ${a.name}`,
    openGraph: { images: cover ? [{ url: cover, width: 1200, height: 1200 }] : undefined },
  }
}

export default function AlbumPage({ params, searchParams }: PageProps<"/album/[id]">) {
  return (
    <div className="mx-auto flex max-w-[100rem] flex-col gap-8 px-4 pt-6 pb-10 md:px-8 md:pt-2">
      <Suspense fallback={<CollectionSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ id }, { song }]) =>
          isLibraryId(id) ? (
            <LibraryAlbum id={id} />
          ) : (
            <CatalogAlbum id={id} highlight={typeof song === "string" ? song : undefined} />
          )
        )}
      </Suspense>
    </div>
  )
}

async function CatalogAlbum({ id, highlight }: { id: string; highlight?: string }) {
  const { data: album, failed } = await getAlbum(id)
  if (failed) return <CatalogUnavailable />
  if (!album) notFound()
  return <AlbumView album={album} highlight={highlight} />
}
