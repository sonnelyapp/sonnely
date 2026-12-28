"use client"

import { PlayAllButton } from "@/components/track/play-all-button"
import { TrackRow } from "@/components/track/track-row"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"
import { PulseRows } from "./page-parts"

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
      <PulseRows count={10} />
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
