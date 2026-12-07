import { GenreFilter } from "@/components/genre-filter"
import { HeroCard } from "@/components/track/hero-card"
import { SectionHeader } from "@/components/section-header"
import { RisingCard } from "@/components/track/rising-card"
import { TrackRow } from "@/components/track/track-row"
import { CHART_INFO, getHomeCharts } from "@/lib/charts"
import { RECENT_UPLOAD_DAYS } from "@/lib/tracks"
import { timeAgo } from "@/lib/format"
import { type GenreId, genreLabel, isGenreId } from "@/lib/genres"

export async function HomeCharts({
  searchParams,
}: {
  searchParams: PageProps<"/">["searchParams"]
}) {
  const { genre: genreParam } = await searchParams
  const genre = isGenreId(genreParam) ? genreParam : undefined
  const { now, rising, ranking, latest } = await getHomeCharts(genre)

  const top = ranking[0]

  return (
    <>
      {top ? (
        <HeroCard
          track={top}
          queue={ranking}
          label={genre ? `${genreLabel(genre)} 랭크 1위` : "랭크 1위"}
        />
      ) : (
        <Intro />
      )}

      <GenreFilter active={genre} />

      <section className="flex flex-col gap-3">
        <SectionHeader {...CHART_INFO.rising} href={chartHref("rising", genre)} />
        {rising.length > 0 ? (
          // 좁은 화면에서는 옆으로 넘기는 한 줄, 넓은 화면에서는 6칸
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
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
          <EmptyState genre={genre} message="지금 빠르게 오르는 곡이 없어요." />
        )}
      </section>

      <div className="grid gap-10 lg:grid-cols-2">
        <section className="flex flex-col gap-3">
          <SectionHeader {...CHART_INFO.ranking} href={chartHref("ranking", genre)} />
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
          <SectionHeader {...CHART_INFO.latest} href={chartHref("latest", genre)} />
          {latest.length > 0 ? (
            <ol className="flex flex-col">
              {latest.map((track, i) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  queue={latest}
                  rank={i + 1}
                  meta={timeAgo(track.createdAt, now)}
                />
              ))}
            </ol>
          ) : (
            <EmptyState genre={genre} message={`최근 ${RECENT_UPLOAD_DAYS}일 안에 나온 곡이 없어요.`} />
          )}
        </section>
      </div>
    </>
  )
}

/** 전체보기 링크. 홈에서 고른 장르를 그대로 넘겨요 */
function chartHref(kind: "rising" | "ranking" | "latest", genre?: GenreId) {
  return genre ? `/chart/${kind}?genre=${genre}` : `/chart/${kind}`
}

/** 차트를 불러오는 동안 보여주는 자리표시 */
export function HomeChartsSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true" aria-label="차트 불러오는 중">
      <div className="h-56 animate-pulse rounded-3xl bg-muted sm:h-64" />
      <div className="flex gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-8 w-16 animate-pulse rounded-full bg-muted" />
        ))}
      </div>
      <section className="flex flex-col gap-3">
        <SectionHeader {...CHART_INFO.rising} />
        <div className="flex gap-3 overflow-hidden lg:grid lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="aspect-[4/5] w-40 shrink-0 animate-pulse rounded-xl bg-muted lg:w-auto" />
          ))}
        </div>
      </section>
      <div className="grid gap-10 lg:grid-cols-2">
        {[CHART_INFO.ranking, CHART_INFO.latest].map((section) => (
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

/** 차트가 비었을 때. message가 있으면 장르를 붙여서 그 문구를 보여줘요 */
export function EmptyState({ genre, message }: { genre?: GenreId; message?: string }) {
  return (
    <div className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
      {message
        ? `${genre ? `${genreLabel(genre)} 장르에서 ` : ""}${message}`
        : genre
          ? `아직 ${genreLabel(genre)} 장르의 곡이 없어요.`
          : "아직 올라온 곡이 없어요."}
    </div>
  )
}

/** 아직 1위 곡이 없을 때 대신 보여주는 소개 문구 */
function Intro() {
  return (
    <section className="flex flex-col gap-1.5">
      <p className="text-2xl font-extrabold tracking-tight sm:text-3xl">
        무명도 <span className="text-primary">차트</span>에 오르는 곳
      </p>
      <p className="text-sm text-muted-foreground sm:text-base">
        팔로워 수가 아니라 곡에 대한 반응으로 올라가요. 오늘 올린 곡이 내일의 1위가 될 수 있어요.
      </p>
    </section>
  )
}
