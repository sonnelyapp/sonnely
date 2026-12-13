import { Suspense } from "react"
import type { Metadata } from "next"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { NewBody, NewSkeleton, NewTitle } from "@/components/player-page-ui"
import { getNewReleases } from "@/lib/apple/catalog"
import { songsToTracks, toCollections } from "@/lib/apple/convert"

export const metadata: Metadata = {
  title: "New",
  description: "New songs picked by Apple Music editors, plus recent hits and albums",
}

export default function NewPage() {
  return (
    <div className="mx-auto flex max-w-[100rem] flex-col gap-9 px-4 pt-6 pb-10 md:px-8 md:pt-2">
      <NewTitle />
      <Suspense fallback={<NewSkeleton />}>
        <NewReleases />
      </Suspense>
    </div>
  )
}

async function NewReleases() {
  const { data } = await getNewReleases()
  if (!data) return <CatalogUnavailable />

  return (
    <NewBody
      playlists={toCollections(data.playlists)}
      songs={songsToTracks(data.songs)}
      albums={toCollections(data.albums)}
    />
  )
}
