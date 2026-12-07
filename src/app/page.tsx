import { Suspense } from "react"

import { FollowingFeed } from "./following-feed"
import { HomeCharts, HomeChartsSkeleton } from "./home-charts"

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 pt-8">
      {/* 맨 위에는 이번 주 1위 카드가 나와요 (차트와 같이 불러와요) */}
      <h1 className="sr-only">Loop — 무명도 차트에 오르는 곳</h1>

      {/* 차트: 장르 필터(?genre=)에 따라 달라져서 요청마다 그려요 */}
      <Suspense fallback={<HomeChartsSkeleton />}>
        <HomeCharts searchParams={searchParams} />
      </Suspense>

      {/* 팔로잉 새 곡: 로그인한 사람마다 달라요. 없으면 자리를 차지하지 않아요 */}
      <Suspense fallback={null}>
        <FollowingFeed />
      </Suspense>
    </div>
  )
}
