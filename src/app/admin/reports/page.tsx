import { Suspense } from "react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ModerationButtons } from "@/components/admin/moderation-buttons"
import { Badge } from "@/components/ui/badge"
import { fetchReportQueue, type ReportedTrack } from "@/lib/admin"
import { timeAgo } from "@/lib/format"
import type { ReportReason } from "@/lib/reports/actions"

export const metadata: Metadata = {
  title: "신고 관리",
  robots: { index: false, follow: false },
}

const REASON_LABELS: Record<ReportReason, string> = {
  copyright: "저작권",
  spam: "스팸·광고",
  offensive: "불쾌·유해",
  other: "기타",
}

export default function AdminReportsPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">신고 관리</h1>
      {/* 운영자인지는 로그인 정보로 확인해서 요청마다 그려요 */}
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted/40" />}>
        <ReportQueue />
      </Suspense>
    </div>
  )
}

async function loadQueue() {
  const queue = await fetchReportQueue()
  await io()
  return { queue, now: Date.now() }
}

async function ReportQueue() {
  const { queue, now } = await loadQueue()
  // 운영자가 아니면 이 화면이 있다는 것도 알리지 않아요
  if (!queue) notFound()

  const pending = queue.filter((t) => t.pendingCount > 0)
  const hidden = queue.filter((t) => t.pendingCount === 0 && t.hidden)

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">
          처리 대기 <span className="text-muted-foreground">{pending.length}</span>
        </h2>
        {pending.length === 0 ? (
          <Empty>처리할 신고가 없어요.</Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {pending.map((t) => (
              <ReportCard
                key={t.trackId}
                track={t}
                now={now}
                actions={t.hidden ? ["dismiss", "restore"] : ["hide", "dismiss"]}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">
          숨김 중 <span className="text-muted-foreground">{hidden.length}</span>
        </h2>
        {hidden.length === 0 ? (
          <Empty>숨긴 곡이 없어요.</Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {hidden.map((t) => (
              <ReportCard key={t.trackId} track={t} now={now} actions={["restore"]} />
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

function ReportCard({
  track,
  now,
  actions,
}: {
  track: ReportedTrack
  now: number
  actions: ("hide" | "dismiss" | "restore")[]
}) {
  return (
    <li className="flex flex-col gap-4 rounded-xl border p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/track/${track.trackId}`}
              target="_blank"
              className="truncate font-semibold hover:underline"
            >
              {track.title}
            </Link>
            {track.hidden && <Badge variant="destructive">숨김</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">
            <Link href={`/artist/${track.artistHandle}`} target="_blank" className="hover:underline">
              {track.artistName} (@{track.artistHandle})
            </Link>
            {" · "}
            {timeAgo(track.uploadedAt, now)} 업로드 · 신고 {track.totalCount}건
            {track.pendingCount > 0 && ` (대기 ${track.pendingCount})`}
          </p>
        </div>
        <ModerationButtons trackId={track.trackId} actions={actions} />
      </div>

      {track.reports.length > 0 && (
        <ul className="flex flex-col gap-2 border-t pt-3 text-sm">
          {track.reports.slice(0, 10).map((r, i) => (
            <li key={i} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <Badge variant="secondary">{REASON_LABELS[r.reason]}</Badge>
              <span className="text-xs text-muted-foreground">{timeAgo(r.createdAt, now)}</span>
              {r.resolution && (
                <span className="text-xs text-muted-foreground">
                  · {r.resolution === "hidden" ? "숨김 처리" : "문제 없음 처리"}
                </span>
              )}
              {r.detail && (
                <p className="w-full whitespace-pre-line text-muted-foreground">{r.detail}</p>
              )}
            </li>
          ))}
          {track.reports.length > 10 && (
            <li className="text-xs text-muted-foreground">외 {track.reports.length - 10}건</li>
          )}
        </ul>
      )}
    </li>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
      {children}
    </p>
  )
}
