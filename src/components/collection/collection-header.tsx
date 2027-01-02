"use client"

import type { ReactNode } from "react"
import Link from "next/link"

import { CoverBackdrop } from "@/components/ambient/cover-backdrop"
import { CoverArt } from "@/components/cover-art"
import { LibraryActions, type LibraryTarget } from "@/components/library/library-actions"
import { PlayAllButton } from "@/components/track/play-all-button"
import { ExplicitBadge } from "@/components/track/track-row"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"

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
  playActions,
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
  /** "전체 재생" 바로 옆에 붙는 버튼 (플레이리스트의 "곡 고르기") */
  playActions?: ReactNode
  /** 보관함에 담기·지우기 버튼 (카탈로그 화면은 담기, 보관함에 있으면 ⋯ 메뉴로 지우기) */
  library?: LibraryTarget
}) {
  return (
    <section className="flex flex-col gap-6 sm:flex-row sm:items-end sm:gap-9">
      <CoverBackdrop hue={coverHue} src={coverUrl} />
      <CoverArt
        hue={coverHue}
        src={coverUrl}
        className="mx-auto w-full max-w-64 rounded-3xl shadow-2xl shadow-black/35 sm:mx-0 sm:w-56 lg:max-w-none lg:w-72"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-sm font-semibold text-foreground/70">{label}</p>
        <h1 className="flex items-center gap-3 text-3xl leading-[1.1] font-extrabold tracking-[-0.035em] text-balance break-words sm:text-4xl lg:text-6xl">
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
        <p className="text-sm text-foreground/65">{meta.filter(Boolean).join(" · ")}</p>
        {description && (
          <p className="line-clamp-3 max-w-2xl text-sm leading-relaxed whitespace-pre-line text-foreground/80">
            {description}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <PlayAllButton tracks={tracks} />
          {playActions}
          {library && <LibraryActions target={library} name={title} detail={subtitle} description={description} />}
        </div>
      </div>
    </section>
  )
}

export function CollectionSkeleton() {
  const t = useT().collection
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-label={t.loading}>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:gap-8">
        <div className="mx-auto aspect-square w-full max-w-64 animate-pulse rounded-3xl bg-muted sm:mx-0 sm:w-56 lg:max-w-none lg:w-72" />
        <div className="flex flex-1 flex-col gap-3">
          <div className="h-4 w-16 animate-pulse rounded bg-muted" />
          <div className="h-9 w-2/3 animate-pulse rounded bg-muted" />
          <div className="h-5 w-1/3 animate-pulse rounded bg-muted" />
          <div className="mt-2 h-10 w-28 animate-pulse rounded-full bg-muted" />
        </div>
      </div>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-2xl bg-muted" />
      ))}
    </div>
  )
}
