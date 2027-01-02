"use client"

import { CollectionCard, FeaturedCard } from "@/components/collection/collection-card"
import { ShelfSection } from "@/components/collection/shelf-section"
import { TrackRow } from "@/components/track/track-row"
import type { Collection, Track } from "@/lib/types"
import { cn } from "@/lib/utils"

export function PageTitle({ children }: { children: React.ReactNode }) {
  return <h1 className="text-[2rem] leading-tight font-extrabold tracking-[-0.035em] md:text-[2.75rem]">{children}</h1>
}

/** A row of albums or playlists. Nothing when there are none */
export function CollectionShelf({
  title,
  items,
  showYear,
}: {
  title: string
  items: Collection[]
  showYear?: boolean
}) {
  if (items.length === 0) return null
  return (
    <ShelfSection title={title}>
      {items.map((item) => (
        <CollectionCard key={item.id} item={item} showYear={showYear} />
      ))}
    </ShelfSection>
  )
}

export function FeaturedShelf({ title, items }: { title: string; items: Collection[] }) {
  if (items.length === 0) return null
  return (
    <ShelfSection title={title} size="large">
      {items.map((item, i) => (
        <FeaturedCard key={item.id} item={item} wide={i === 0} />
      ))}
    </ShelfSection>
  )
}

/** Songs in two columns on a wide screen, the first half on the left */
export function SongColumns({ songs, ranked }: { songs: Track[]; ranked?: boolean }) {
  const half = Math.ceil(songs.length / 2)
  return (
    <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
      {[songs.slice(0, half), songs.slice(half)].map((column, c) => (
        <ol key={c} className="flex min-w-0 flex-col">
          {column.map((track, i) => (
            <TrackRow
              key={track.id}
              track={track}
              queue={songs}
              rank={ranked ? c * half + i + 1 : undefined}
              showAlbum={false}
            />
          ))}
        </ol>
      ))}
    </div>
  )
}

/** Gray rows in place of songs that are still loading */
export function PulseRows({ count, className = "h-13" }: { count: number; className?: string }) {
  return Array.from({ length: count }, (_, i) => (
    <div key={i} className={cn("animate-pulse rounded-2xl bg-muted", className)} />
  ))
}
