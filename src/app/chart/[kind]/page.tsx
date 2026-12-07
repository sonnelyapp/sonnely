import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { GenreFilter } from "@/components/genre-filter"
import { PlayAllButton } from "@/components/track/play-all-button"
import { TrackRow } from "@/components/track/track-row"
import { CHART_KINDS, type ChartKind, getFullChart, isChartKind } from "@/lib/charts"
import { timeAgo } from "@/lib/format"
import { type GenreId, genreLabel, isGenreId } from "@/lib/genres"
import { cn } from "@/lib/utils"

const CHARTS: Record<ChartKind, { title: string; description: string }> = {
  rising: {
    title: "급상승",
    description: "올라온 지 7일 이내, 반응이 빠르게 오르는 곡",
  },
  ranking: {
    title: "랭크",
    description: "최근 7일 반응 점수 기준 주간 순위",
  },
  latest: {
    title: "최신곡",
    description: "방금 올라온 곡부터. 누구에게나 첫 무대",
  },
}

export async function generateMetadata({ params }: PageProps<"/chart/[kind]">): Promise<Metadata> {
  const { kind } = await params
  if (!isChartKind(kind)) return { title: "차트를 찾을 수 없어요" }
  return { title: `${CHARTS[kind].title} 차트`, description: CHARTS[kind].description }
}

export default function ChartPage({ params, searchParams }: PageProps<"/chart/[kind]">) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10">
      <Suspense fallback={<ChartSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ kind }, { genre }]) => {
          if (!isChartKind(kind)) notFound()
          return <ChartDetail kind={kind} genre={isGenreId(genre) ? genre : undefined} />
        })}
      </Suspense>
    </div>
  )
}

async function ChartDetail({ kind, genre }: { kind: ChartKind; genre?: GenreId }) {
  const { now, tracks } = await getFullChart(kind, genre)
  const chart = CHARTS[kind]

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight">
          {genre && <span className="text-primary">{genreLabel(genre)} </span>}
          {chart.title} 차트
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">{chart.description}</p>
      </div>

      <ChartTabs active={kind} genre={genre} />
      <GenreFilter active={genre} basePath={`/chart/${kind}`} />

      {tracks.length === 0 ? (
        <div className="rounded-xl border border-dashed px-4 py-16 text-center text-sm text-muted-foreground">
          {genre ? `아직 ${genreLabel(genre)} 장르의 곡이 없어요.` : "아직 올라온 곡이 없어요."}{" "}
          <Link href="/upload" className="font-semibold text-primary hover:underline">
            첫 곡의 주인공이 되어보세요!
          </Link>
        </div>
      ) : (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              {kind === "latest" ? `최근 곡 ${tracks.length}개` : `TOP ${tracks.length}`}
            </p>
            <PlayAllButton tracks={tracks} />
          </div>
          <ol className="flex flex-col">
            {tracks.map((track, i) => (
              <TrackRow
                key={track.id}
                track={track}
                queue={tracks}
                rank={kind === "latest" ? undefined : i + 1}
                meta={kind === "ranking" ? undefined : timeAgo(track.createdAt, now)}
              />
            ))}
          </ol>
        </section>
      )}
    </>
  )
}

/** 급상승 · 랭크 · 최신곡 사이를 오가는 탭. 고른 장르는 그대로 유지해요 */
function ChartTabs({ active, genre }: { active: ChartKind; genre?: GenreId }) {
  return (
    <nav aria-label="차트 종류" className="flex gap-2 border-b">
      {CHART_KINDS.map((kind) => (
        <Link
          key={kind}
          href={genre ? `/chart/${kind}?genre=${genre}` : `/chart/${kind}`}
          aria-current={kind === active ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 px-3 pb-2.5 text-base font-bold transition-colors",
            kind === active
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          {CHARTS[kind].title}
        </Link>
      ))}
    </nav>
  )
}

function ChartSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="차트 불러오는 중">
      <div className="h-9 w-48 animate-pulse rounded bg-muted" />
      <div className="h-9 w-72 animate-pulse rounded bg-muted" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    </div>
  )
}
