import { CoverArt } from "@/components/cover-art"
import { IntentLink } from "@/components/intent-link"
import { releaseYear } from "@/lib/format"
import type { ArtistSummary, Collection } from "@/lib/types"
import { cn } from "@/lib/utils"
import styles from "./featured-card.module.css"

/** The cover grows a little inside its frame under the mouse */
export const coverZoom =
  "[&_img]:transition-[scale] [&_img]:duration-500 [&_img]:ease-out group-hover:[&_img]:scale-105 motion-reduce:[&_img]:transition-none motion-reduce:group-hover:[&_img]:scale-100"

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
    <IntentLink href={item.href} className={cn("group flex min-w-0 flex-col gap-2", className)}>
      <CoverArt
        hue={item.coverHue}
        src={item.coverUrl}
        className={cn("w-full rounded-2xl shadow-md shadow-black/10", coverZoom)}
      />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{item.title}</span>
        {sub && <span className="block truncate text-xs text-muted-foreground">{sub}</span>}
      </span>
    </IntentLink>
  )
}

export function ArtistCard({ artist, className }: { artist: ArtistSummary; className?: string }) {
  return (
    <IntentLink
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
            className="absolute inset-0 size-full object-cover transition-[scale] duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-3xl font-bold text-muted-foreground">
            {artist.name.slice(0, 1)}
          </span>
        )}
      </span>
      <span className="w-full min-w-0">
        <span className="block truncate text-sm font-semibold">{artist.name}</span>
        {artist.genre && <span className="block truncate text-xs text-muted-foreground">{artist.genre}</span>}
      </span>
    </IntentLink>
  )
}

/**
 * 홈 맨 위 추천처럼 크게 보여주는 카드의 겉모습.
 * 커버가 같은 커버를 흐리게 늘린 색으로 녹아들고, 그 위에 작은 설명 + 제목을 얹어요.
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
      <CoverArt hue={coverHue} src={coverUrl} plain className={cn("absolute", styles.colors)} />
      <CoverArt hue={coverHue} src={coverUrl} className={cn("absolute", styles.cover)}>
        {children}
      </CoverArt>
      <span className={styles.text}>
        {caption && <span className={styles.caption}>{caption}</span>}
        <span className={styles.name}>{title}</span>
      </span>
    </>
  )
}

export const featuredCardClass = styles.card

/** 홈 맨 위 추천처럼 크게 보여주는 앨범·플레이리스트 카드 */
export function FeaturedCard({
  item,
  wide = false,
}: {
  item: Collection
  /** As wide as two cards on a large screen */
  wide?: boolean
}) {
  return (
    <IntentLink href={item.href} data-wide={wide ? "" : undefined} className={featuredCardClass}>
      <FeaturedCardBody coverHue={item.coverHue} coverUrl={item.coverUrl} caption={item.subtitle} title={item.title} />
    </IntentLink>
  )
}
