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
 * 홈 맨 위 추천처럼 크게 보여주는 세로 카드의 겉모습.
 * 정사각 커버 아래를 같은 커버를 흐리게 늘린 색으로 채우고, 그 위에 작은 설명 + 제목을 얹어요.
 * 앨범·플레이리스트(링크)와 라디오 스테이션(버튼)이 같이 써요.
 */
export function FeaturedCardBody({
  coverHue,
  coverUrl,
  caption,
  title,
  children,
}: {
  coverHue: number
  coverUrl?: string
  caption?: string
  title: string
  /** 커버 위에 얹을 것 (예: 재생 버튼) */
  children?: React.ReactNode
}) {
  return (
    <>
      <CoverArt
        hue={coverHue}
        src={coverUrl}
        plain
        className="absolute inset-0 -z-10 size-full scale-125 rounded-none blur-2xl saturate-150"
      />
      <CoverArt hue={coverHue} src={coverUrl} className="w-full rounded-none transition-[filter] group-hover:brightness-90">
        {children}
      </CoverArt>
      <span className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-gradient-to-t from-black/75 via-black/45 to-transparent px-3.5 pt-12 pb-3.5 text-left text-white">
        {caption && <span className="truncate text-xs text-white/75">{caption}</span>}
        <span className="line-clamp-2 text-[15px] leading-snug font-bold">{title}</span>
      </span>
    </>
  )
}

export const featuredCardClass =
  "group relative isolate block aspect-[4/5] overflow-hidden rounded-2xl shadow-sm ring-1 ring-foreground/10"

/** 홈 맨 위 추천처럼 크게 보여주는 앨범·플레이리스트 카드 */
export function FeaturedCard({
  item,
  caption,
  className,
}: {
  item: Collection
  /** 제목 위 작은 글씨 (예: "나만을 위한 추천"). 없으면 큐레이터·아티스트 */
  caption?: string
  className?: string
}) {
  return (
    <Link href={item.href} className={cn(featuredCardClass, className)}>
      <FeaturedCardBody
        coverHue={item.coverHue}
        coverUrl={item.coverUrl}
        caption={caption ?? item.subtitle}
        title={item.title}
      />
    </Link>
  )
}
