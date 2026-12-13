import { Suspense } from "react"
import type { Metadata } from "next"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { ChartBody, ChartHeading, ChartSkeleton } from "@/components/player-page-ui"
import { getSongChart } from "@/lib/apple/catalog"
import { songsToTracks } from "@/lib/apple/convert"

export const metadata: Metadata = {
  title: "Top Charts",
  description: "The 100 most-played songs on Apple Music in Korea right now",
}

const CHART_SIZE = 100

export default function ChartPage() {
  return (
    <div className="mx-auto flex max-w-[100rem] flex-col gap-6 px-4 pt-6 pb-10 md:px-8 md:pt-2">
      <ChartHeading size={CHART_SIZE} />
      <Suspense fallback={<ChartSkeleton />}>
        <SongChart />
      </Suspense>
    </div>
  )
}

async function SongChart() {
  const { data } = await getSongChart(CHART_SIZE)
  if (!data) return <CatalogUnavailable />
  const tracks = songsToTracks(data.results.songs?.[0]?.data)
  return <ChartBody tracks={tracks} />
}
