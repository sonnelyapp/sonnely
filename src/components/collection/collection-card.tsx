import Link from "next/link"

import { CoverArt } from "@/components/cover-art"
import { releaseYear } from "@/lib/format"
import type { ArtistSummary, Collection } from "@/lib/types"
import { cn } from "@/lib/utils"

/** 앨범·플레이리스트 카드: 정사각 커버 아래에 제목 두 줄 */
export function CollectionCard({
  item,
  showYear = false,
  className,
}: {
  item: Collection
  /** 아티스트 페이지처럼 아티스트가 다 같을 때는 연도를 보여줘요 */
  showYear?: boolean
  className?: string
}) {
  const sub = showYear ? (releaseYear(item.releaseDate) ?? item.subtitle) : item.subtitle
  return (
    <Link href={item.href} className={cn("group flex min-w-0 flex-col gap-2", className)}>
      <CoverArt
        hue={item.coverHue}
        src={item.coverUrl}
        className="w-full rounded-lg shadow-sm transition-[filter] group-hover:brightness-90"
      />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold group-hover:underline">{item.title}</span>
        {sub && <span className="block truncate text-xs text-muted-foreground">{sub}</span>}
      </span>
    </Link>
  )
}

/** 아티스트 카드: 동그란 사진 + 이름 */
export function ArtistCard({ artist, className }: { artist: ArtistSummary; className?: string }) {
  return (
    <Link
      href={`/artist/${artist.id}`}
      className={cn("group flex min-w-0 flex-col items-center gap-2 text-center", className)}
    >
      <span className="relative block aspect-square w-full overflow-hidden rounded-full bg-muted">
        {artist.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Apple 이미지 서버에서 크기를 골라 바로 받아요
          <img
            src={artist.imageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover transition-[filter] group-hover:brightness-90"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-3xl font-bold text-muted-foreground">
            {artist.name.slice(0, 1)}
          </span>
        )}
      </span>
      <span className="w-full min-w-0">
        <span className="block truncate text-sm font-semibold group-hover:underline">{artist.name}</span>
        {artist.genre && <span className="block truncate text-xs text-muted-foreground">{artist.genre}</span>}
      </span>
    </Link>
  )
}

/**
 * 카드 한 줄. 좁은 화면에서는 옆으로 넘기고, 넓은 화면에서는 칸에 맞춰 줄을 바꿔요.
 * (6칸을 넘는 카드는 넓은 화면에서도 옆으로 넘겨요)
 */
export function Shelf({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "-mx-4 grid snap-x auto-cols-[42%] grid-flow-col gap-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:auto-cols-[28%] lg:auto-cols-[calc((100%-5*1rem)/6)] lg:mx-0 lg:px-0",
        className
      )}
    >
      {children}
    </div>
  )
}
