"use client"

import { ShelfSection } from "@/components/collection/shelf-section"
import { StationCard } from "@/components/radio/station-card"
import { useT } from "@/lib/i18n/locale"
import type { Station } from "@/lib/types"
import { PageTitle } from "./page-parts"

export function RadioHeading() {
  const t = useT().radio
  return (
    <div className="flex flex-col gap-1">
      <PageTitle>{t.title}</PageTitle>
      <p className="text-sm text-muted-foreground">{t.connectNote}</p>
    </div>
  )
}

export function RadioSkeleton() {
  const t = useT()
  return (
    <div className="flex flex-col gap-9" aria-busy="true" aria-label={t.collection.loading}>
      {[0, 1].map((row) => (
        <div key={row} className="flex flex-col gap-3">
          <div className="h-7 w-40 animate-pulse rounded-md bg-muted" />
          <div className="flex gap-4 overflow-hidden">
            {Array.from({ length: 6 }, (_, i) => (
              <div
                key={i}
                className="aspect-square w-[42%] shrink-0 animate-pulse rounded-2xl bg-muted sm:w-[28%] lg:w-[calc((100%-4*1rem)/5)] xl:w-[calc((100%-5*1rem)/6)]"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function RadioShelves({
  live,
  korean,
  genres,
}: {
  live: Station[]
  korean: Station[]
  genres: { title: string; stations: Station[] }[]
}) {
  const t = useT().radio
  const shelves = [
    { title: t.live, stations: live },
    { title: t.korean, stations: korean },
    ...genres,
  ]
  return shelves
    .filter((shelf) => shelf.title && shelf.stations.length > 0)
    .map((shelf) => (
      <ShelfSection key={shelf.title} title={shelf.title}>
        {shelf.stations.map((station) => (
          <StationCard key={station.id} station={station} />
        ))}
      </ShelfSection>
    ))
}
