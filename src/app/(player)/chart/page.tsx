import { Suspense } from "react"
import type { Metadata } from "next"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { PlayAllButton } from "@/components/track/play-all-button"
import { TrackRow } from "@/components/track/track-row"
import { getSongChart } from "@/lib/apple/catalog"
import { songsToTracks } from "@/lib/apple/convert"

export const metadata: Metadata = {
  title: "Top Charts",
  description: "지금 한국 Apple Music에서 많이 듣는 곡 100",
}

const CHART_SIZE = 100

export default function ChartPage() {
  return (
    <div className="mx-auto flex max-w-[100rem] flex-col gap-6 px-4 pt-6 pb-10 md:px-8 md:pt-2">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold tracking-tight">인기 차트</h1>
        <p className="text-sm text-muted-foreground">
          지금 한국 Apple Music에서 많이 듣는 곡 {CHART_SIZE}
        </p>
      </div>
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

function ChartSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="불러오는 중">
      <div className="mb-4 h-10 w-28 animate-pulse rounded-full bg-muted" />
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="h-13 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}
