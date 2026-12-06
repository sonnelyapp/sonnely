import "server-only"

import type { ReportReason } from "./reports/actions"
import { createClient } from "./supabase/server"

export type ReportedTrack = {
  trackId: string
  title: string
  artistHandle: string
  artistName: string
  hidden: boolean
  uploadedAt: string
  pendingCount: number
  totalCount: number
  lastReportedAt: string | null
  reports: {
    reason: ReportReason
    detail: string | null
    createdAt: string
    resolution: "hidden" | "dismissed" | null
  }[]
}

type QueueRow = {
  track_id: string
  title: string
  artist_handle: string
  artist_name: string
  is_hidden: boolean
  uploaded_at: string
  pending_count: number
  total_count: number
  last_reported_at: string | null
  reports: {
    reason: ReportReason
    detail: string | null
    created_at: string
    resolution: "hidden" | "dismissed" | null
  }[]
}

/** 처리 안 된 신고가 있는 곡과 숨김 중인 곡. 운영자가 아니면 null */
export async function fetchReportQueue(): Promise<ReportedTrack[] | null> {
  const supabase = await createClient()
  if (!supabase) return null
  const { data, error } = await supabase.rpc("admin_report_queue")
  if (error) {
    if (error.code !== "42501") console.error("[admin] admin_report_queue", error.message)
    return null
  }
  return (data as QueueRow[]).map((row) => ({
    trackId: row.track_id,
    title: row.title,
    artistHandle: row.artist_handle,
    artistName: row.artist_name,
    hidden: row.is_hidden,
    uploadedAt: row.uploaded_at,
    pendingCount: Number(row.pending_count),
    totalCount: Number(row.total_count),
    lastReportedAt: row.last_reported_at,
    reports: row.reports.map((r) => ({
      reason: r.reason,
      detail: r.detail,
      createdAt: r.created_at,
      resolution: r.resolution,
    })),
  }))
}
