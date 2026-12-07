/**
 * 차트 계산 규칙.
 * 지금은 요청 때 최근 곡을 불러와 서버에서 계산하고, 곡이 많아지면 DB 예약 작업으로 옮겨요.
 */
import { io } from "next/cache"

import type { GenreId } from "./genres"
import { getMockTracks } from "./mock-data"
import { fetchRecentTracks } from "./tracks"
import type { Track } from "./types"

const HOUR = 3_600_000
const RISING_WINDOW_HOURS = 24 * 7

function ageHours(track: Track, now: number): number {
  return Math.max(0, (now - new Date(track.createdAt).getTime()) / HOUR)
}

/** 반응 점수: 고유 청취자 × 1 + 완주 × 2 + 좋아요 × 3 */
export function engagementScore(track: Track): number {
  const { uniqueListeners7d, completes7d, likes7d } = track.stats
  return uniqueListeners7d + completes7d * 2 + likes7d * 3
}

function byGenre(tracks: Track[], genre?: GenreId): Track[] {
  return genre ? tracks.filter((t) => t.genre === genre) : tracks
}

/** 최신곡: 올라온 순서대로. 누구에게나 첫 기회 */
export function getLatestChart(tracks: Track[], genre?: GenreId): Track[] {
  return byGenre(tracks, genre).toSorted(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
}

/** 급상승: 7일 이내 곡 중 나이에 비해 반응이 빠른 곡. 오래될수록 점수가 줄어요 */
export function getRisingChart(tracks: Track[], now: number, genre?: GenreId): Track[] {
  const score = (t: Track) => engagementScore(t) / Math.pow(ageHours(t, now) + 2, 1.2)
  return byGenre(tracks, genre)
    .filter((t) => ageHours(t, now) <= RISING_WINDOW_HOURS)
    .toSorted((a, b) => score(b) - score(a))
}

/** 랭크: 최근 7일 반응 점수 순 (주간 종합) */
export function getRankingChart(tracks: Track[], genre?: GenreId): Track[] {
  return byGenre(tracks, genre).toSorted((a, b) => engagementScore(b) - engagementScore(a))
}

/** 홈 화면에 필요한 차트를 한 번에 불러와요 */
export async function getHomeCharts(genre?: GenreId) {
  // 현재 시각은 요청마다 달라서, 미리 만들어 두지 않고 요청 때 계산해요
  await io()
  const now = Date.now()
  // Supabase가 연결되지 않은 개발 환경에서만 목업 곡을 보여줘요
  const tracks = (await fetchRecentTracks()) ?? getMockTracks(now)
  return {
    now,
    rising: getRisingChart(tracks, now, genre).slice(0, 6),
    ranking: getRankingChart(tracks, genre).slice(0, 10),
    latest: getLatestChart(tracks, genre).slice(0, 10),
  }
}

export type ChartKind = "rising" | "ranking" | "latest"

export const CHART_KINDS: ChartKind[] = ["rising", "ranking", "latest"]

export function isChartKind(value: unknown): value is ChartKind {
  return typeof value === "string" && (CHART_KINDS as string[]).includes(value)
}

/** 차트 전체보기용: 한 종류의 차트를 100위까지 */
export async function getFullChart(kind: ChartKind, genre?: GenreId, limit = 100) {
  await io()
  const now = Date.now()
  const tracks = (await fetchRecentTracks()) ?? getMockTracks(now)
  const chart =
    kind === "rising"
      ? getRisingChart(tracks, now, genre)
      : kind === "ranking"
        ? getRankingChart(tracks, genre)
        : getLatestChart(tracks, genre)
  return { now, tracks: chart.slice(0, limit) }
}
