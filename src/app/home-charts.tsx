import Link from "next/link"
import { Clock, Trophy, TrendingUp } from "lucide-react"

import { GenreFilter } from "@/components/genre-filter"
import { RisingCard } from "@/components/track/rising-card"
import { TrackRow } from "@/components/track/track-row"
import { getHomeCharts } from "@/lib/charts"
import { timeAgo } from "@/lib/format"
import { type GenreId, genreLabel, isGenreId } from "@/lib/genres"

const SECTIONS = {
  rising: {
    icon: <TrendingUp className="size-5" />,
    title: "급상승",
    description: "올라온 지 7일 이내, 반응이 빠르게 오르는 곡",
  },
  ranking: {
    icon: <Trophy className="size-5" />,
    title: "랭크",
    description: "최근 7일 반응 점수 기준 주간 순위",
  },
  latest: {
    icon: <Clock className="size-5" />,
    title: "최신곡",
    description: "방금 올라온 곡부터. 누구에게나 첫 무대",
  },
} as const

export async function HomeCharts({
  searchParams,
}: {
  searchParams: PageProps<"/">["searchParams"]
}) {
  const { genre: genreParam } = await searchParams
  const genre = isGenreId(genreParam) ? genreParam : undefined
  const { now, rising, ranking, latest } = await getHomeCharts(genre)

  return (
    <>
      <GenreFilter active={genre} />

      <section className="flex flex-col gap-3">
        <SectionHeader {...SECTIONS.rising} />
        {rising.length > 0 ? (
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-6">
            {rising.map((track, i) => (
              <RisingCard
                key={track.id}
                track={track}
                queue={rising}
                rank={i + 1}
                label={`${timeAgo(track.createdAt, now)} 업로드`}
              />
            ))}
          </div>
        ) : (
          <EmptyState genre={genre} />
        )}
      </section>

      <div className="grid gap-10 lg:grid-cols-2">
        <section className="flex flex-col gap-3">
          <SectionHeader {...SECTIONS.ranking} />
          {ranking.length > 0 ? (
            <ol className="flex flex-col">
              {ranking.map((track, i) => (
                <TrackRow key={track.id} track={track} queue={ranking} rank={i + 1} />
              ))}
            </ol>
          ) : (
            <EmptyState genre={genre} />
          )}
        </section>

        <section className="flex flex-col gap-3">
          <SectionHeader {...SECTIONS.latest} />
          {latest.length > 0 ? (
            <ul className="flex flex-col">
              {latest.map((track) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  queue={latest}
                  meta={timeAgo(track.createdAt, now)}
                />
              ))}
            </ul>
          ) : (
            <EmptyState genre={genre} />
          )}
        </section>
      </div>
    </>
  )
}

/** 차트를 불러오는 동안 보여주는 자리표시 */
export function HomeChartsSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true" aria-label="차트 불러오는 중">
      <div className="flex gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-8 w-16 animate-pulse rounded-full bg-muted" />
        ))}
      </div>
      <section className="flex flex-col gap-3">
        <SectionHeader {...SECTIONS.rising} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="aspect-square animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </section>
      <div className="grid gap-10 lg:grid-cols-2">
        {[SECTIONS.ranking, SECTIONS.latest].map((section) => (
          <section key={section.title} className="flex flex-col gap-3">
            <SectionHeader {...section} />
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}

function SectionHeader({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode
  title: string
  description: string
}) {
  return (
    <div className="flex items-baseline gap-3">
      <h2 className="flex items-center gap-2 self-center text-xl font-bold">
        <span className="text-primary">{icon}</span>
        {title}
      </h2>
      <p className="truncate text-sm text-muted-foreground">{description}</p>
    </div>
  )
}

function EmptyState({ genre }: { genre?: GenreId }) {
  return (
    <div className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
      {genre ? `아직 ${genreLabel(genre)} 장르의 곡이 없어요.` : "아직 올라온 곡이 없어요."}{" "}
      <Link href="/upload" className="font-semibold text-primary hover:underline">
        첫 곡의 주인공이 되어보세요!
      </Link>
    </div>
  )
}
