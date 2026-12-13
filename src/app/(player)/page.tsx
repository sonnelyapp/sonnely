import { Suspense } from "react"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { ForYou, RecentlyPlayed } from "@/components/library/recently-played"
import { HomeChartsBody, HomeSkeleton, HomeTitle } from "@/components/player-page-ui"
import { getCharts } from "@/lib/apple/catalog"
import { songsToTracks, toCollections } from "@/lib/apple/convert"

const HOME_SONGS = 10

export default function HomePage() {
  return (
    <div className="mx-auto flex max-w-[100rem] flex-col gap-9 px-4 pt-6 md:px-8 md:pt-2">
      <HomeTitle />
      <ForYou />
      <RecentlyPlayed />
      <Suspense fallback={<HomeSkeleton />}>
        <HomeCharts />
      </Suspense>
    </div>
  )
}

async function HomeCharts() {
  const { data } = await getCharts(20)
  if (!data) return <CatalogUnavailable />

  const songs = songsToTracks(data.results.songs?.[0]?.data).slice(0, HOME_SONGS)
  const albums = toCollections(data.results.albums?.[0]?.data)
  const playlists = toCollections(data.results.playlists?.[0]?.data, "Apple Music")

  return <HomeChartsBody songs={songs} albums={albums} playlists={playlists} />
}
