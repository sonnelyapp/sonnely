"use client"

import { PageTint } from "@/components/ambient/page-tint"
import { PlayAllButton } from "@/components/track/play-all-button"
import { TrackRow } from "@/components/track/track-row"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"
import { ChartPodium } from "./chart-podium"
import { PageTitle, PulseRows } from "./page-parts"

export function ChartHeading({ size }: { size: number }) {
  const t = useT().chart
  return (
    <div className="flex flex-col gap-1">
      <PageTitle>{t.title}</PageTitle>
      <p className="text-sm text-muted-foreground">{t.subtitle(size)}</p>
    </div>
  )
}

export function ChartSkeleton() {
  const t = useT()
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label={t.collection.loading}>
      <div className="mb-4 h-10 w-28 animate-pulse rounded-full bg-muted" />
      <PulseRows count={10} />
    </div>
  )
}

export function ChartBody({ tracks }: { tracks: Track[] }) {
  return (
    <>
      {tracks[0] && <PageTint hue={tracks[0].coverHue} src={tracks[0].coverUrl} faint />}
      <PlayAllButton tracks={tracks} className="self-start" />
      <ChartPodium tracks={tracks} />
      <ol start={4} className="flex flex-col">
        {tracks.slice(3).map((track, i) => (
          <TrackRow key={track.id} track={track} queue={tracks} rank={i + 4} />
        ))}
      </ol>
    </>
  )
}
