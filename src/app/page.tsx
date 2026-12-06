import { Suspense } from "react"
import Link from "next/link"
import { Upload } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { FollowingFeed } from "./following-feed"
import { HomeCharts, HomeChartsSkeleton } from "./home-charts"

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 pt-8">
      {/* 소개: 주소와 상관없어서 미리 만들어 둬요 */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            무명도 <span className="text-primary">차트</span>에 오르는 곳
          </h1>
          <p className="text-muted-foreground">
            팔로워 수가 아니라 곡에 대한 반응으로 올라가요. 오늘 올린 곡이 내일의 1위가 될 수 있어요.
          </p>
        </div>
        <Link href="/upload" className={cn(buttonVariants({ size: "lg" }), "gap-1.5 px-4")}>
          <Upload />내 곡 올리기
        </Link>
      </section>

      {/* 팔로잉 새 곡: 로그인한 사람마다 달라요. 없으면 자리를 차지하지 않아요 */}
      <Suspense fallback={null}>
        <FollowingFeed />
      </Suspense>

      {/* 차트: 장르 필터(?genre=)에 따라 달라져서 요청마다 그려요 */}
      <Suspense fallback={<HomeChartsSkeleton />}>
        <HomeCharts searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
