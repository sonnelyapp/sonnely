import Link from "next/link"

import { CoverArt } from "@/components/cover-art"
import { AddToLibraryButton } from "@/components/library/add-to-library-button"
import { PlayAllButton } from "@/components/track/play-all-button"
import { ExplicitBadge } from "@/components/track/track-row"
import type { Track } from "@/lib/types"

/** 앨범·플레이리스트 페이지 위쪽: 큰 커버, 제목, 만든 사람, 정보 한 줄, 전체 재생 */
export function CollectionHeader({
  label,
  title,
  subtitle,
  subtitleHref,
  meta,
  description,
  coverUrl,
  coverHue,
  explicit,
  tracks,
  library,
}: {
  label: string
  title: string
  subtitle?: string
  subtitleHref?: string
  /** "2024 · 곡 12개 · 41분" 같은 정보 조각들 */
  meta: (string | undefined)[]
  description?: string
  coverUrl?: string
  coverHue: number
  explicit?: boolean
  tracks: Track[]
  /** Apple Music 카탈로그 항목이면 "보관함에 추가" 버튼을 같이 보여줘요 */
  library?: { kind: "albums" | "playlists"; id: string }
}) {
  return (
    <section className="flex flex-col gap-6 sm:flex-row sm:items-end sm:gap-8">
      <CoverArt
        hue={coverHue}
        src={coverUrl}
        className="mx-auto w-full max-w-64 rounded-2xl shadow-2xl shadow-black/25 sm:mx-0 sm:w-56"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-sm font-semibold text-muted-foreground">{label}</p>
        <h1 className="flex items-center gap-2 text-3xl font-extrabold tracking-tight break-words sm:text-4xl">
          <span className="min-w-0">{title}</span>
          {explicit && <ExplicitBadge className="size-5 text-[11px]" />}
        </h1>
        {subtitle &&
          (subtitleHref ? (
            <Link href={subtitleHref} className="w-max max-w-full truncate text-lg font-semibold text-primary hover:underline">
              {subtitle}
            </Link>
          ) : (
            <p className="truncate text-lg font-semibold">{subtitle}</p>
          ))}
        <p className="text-sm text-muted-foreground">{meta.filter(Boolean).join(" · ")}</p>
        {description && (
          <p className="line-clamp-3 max-w-2xl text-sm leading-relaxed whitespace-pre-line text-foreground/80">
            {description}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <PlayAllButton tracks={tracks} />
          {library && <AddToLibraryButton kind={library.kind} id={library.id} />}
        </div>
      </div>
    </section>
  )
}

export function CollectionSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-label="불러오는 중">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:gap-8">
        <div className="mx-auto aspect-square w-full max-w-64 animate-pulse rounded-2xl bg-muted sm:mx-0 sm:w-56" />
        <div className="flex flex-1 flex-col gap-3">
          <div className="h-4 w-16 animate-pulse rounded bg-muted" />
          <div className="h-9 w-2/3 animate-pulse rounded bg-muted" />
          <div className="h-5 w-1/3 animate-pulse rounded bg-muted" />
          <div className="mt-2 h-10 w-28 animate-pulse rounded-full bg-muted" />
        </div>
      </div>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}
