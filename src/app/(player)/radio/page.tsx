import { Suspense } from "react"
import type { Metadata } from "next"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { ShelfSection } from "@/components/collection/shelf-section"
import { StationCard } from "@/components/radio/station-card"
import { getRadio } from "@/lib/apple/catalog"
import { stationsToCards } from "@/lib/apple/convert"
import type { Station } from "@/lib/types"

export const metadata: Metadata = {
  title: "Radio",
  description: "Apple Music 라이브 라디오와 장르별 스테이션",
}

export default function RadioPage() {
  return (
    <div className="mx-auto flex max-w-[100rem] flex-col gap-9 px-4 pt-6 pb-10 md:px-8 md:pt-2">
      <div className="flex flex-col gap-1">
        <h1 className="text-[2rem] leading-tight font-extrabold tracking-tight md:text-[2.25rem]">라디오</h1>
        <p className="text-sm text-muted-foreground">Apple Music을 연결하면 들을 수 있어요.</p>
      </div>
      <Suspense fallback={<RadioSkeleton />}>
        <Stations />
      </Suspense>
    </div>
  )
}

async function Stations() {
  const { data } = await getRadio()
  if (!data) return <CatalogUnavailable />

  const shelves: { title: string; stations: Station[] }[] = [
    { title: "라이브 라디오", stations: stationsToCards(data.live) },
    { title: "한국 음악", stations: stationsToCards(data.korean) },
    ...data.genres.map((genre) => ({
      title: genre.attributes?.name ?? "",
      stations: stationsToCards(genre.relationships?.stations?.data),
    })),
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

function RadioSkeleton() {
  return (
    <div className="flex flex-col gap-9" aria-busy="true" aria-label="불러오는 중">
      {[0, 1].map((row) => (
        <div key={row} className="flex flex-col gap-3">
          <div className="h-7 w-40 animate-pulse rounded-md bg-muted" />
          <div className="flex gap-4 overflow-hidden">
            {Array.from({ length: 6 }, (_, i) => (
              <div
                key={i}
                className="aspect-square w-[42%] shrink-0 animate-pulse rounded-lg bg-muted sm:w-[28%] lg:w-[calc((100%-4*1rem)/5)] xl:w-[calc((100%-5*1rem)/6)]"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
