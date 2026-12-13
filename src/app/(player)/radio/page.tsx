import { Suspense } from "react"
import type { Metadata } from "next"

import { CatalogUnavailable } from "@/components/apple/catalog-unavailable"
import { RadioHeading, RadioShelves, RadioSkeleton } from "@/components/player-page-ui"
import { getRadio } from "@/lib/apple/catalog"
import { stationsToCards } from "@/lib/apple/convert"

export const metadata: Metadata = {
  title: "Radio",
  description: "Apple Music live radio and stations by genre",
}

export default function RadioPage() {
  return (
    <div className="mx-auto flex max-w-[100rem] flex-col gap-9 px-4 pt-6 pb-10 md:px-8 md:pt-2">
      <RadioHeading />
      <Suspense fallback={<RadioSkeleton />}>
        <Stations />
      </Suspense>
    </div>
  )
}

async function Stations() {
  const { data } = await getRadio()
  if (!data) return <CatalogUnavailable />

  return (
    <RadioShelves
      live={stationsToCards(data.live)}
      korean={stationsToCards(data.korean)}
      genres={data.genres.map((genre) => ({
        title: genre.attributes?.name ?? "",
        stations: stationsToCards(genre.relationships?.stations?.data),
      }))}
    />
  )
}
