/**
 * 차트 계산 규칙.
 * - 랭크: 기간 상관없이 전체 인기순
 * - 최신곡: 최근 30일 안에 나온 곡 중 인기순
 * - 급상승: 최근 48시간 반응이 그 전 7일 평균보다 빠르게 늘어난 곡
 * 지금은 요청 때 곡을 불러와 서버에서 계산하고, 곡이 많아지면 DB 예약 작업으로 옮겨요.
 */
import { io } from "next/cache"

import type { GenreId } from "./genres"
import { getMockTracks } from "./mock-data"
import { fetchChartTracks, RECENT_UPLOAD_DAYS } from "./tracks"
import type { Track } from "./types"

const HOUR = 3_600_000
const RISING_FALLBACK_HOURS = 24 * 7

function ageHours(track: Track, now: number): number {
  return Math.max(0, (now - new Date(track.createdAt).getTime()) / HOUR)
}

/** 화면에 보여 줄 차트 이름과 설명 */
export const CHART_INFO = {
  rising: { title: "급상승", description: "최근 48시간 동안 반응이 빠르게 늘고 있는 곡" },
  ranking: { title: "랭크", description: "기간 상관없이 가장 사랑받은 곡" },
  latest: { title: "최신곡", description: `최근 ${RECENT_UPLOAD_DAYS}일 안에 나온 곡 중 인기 있는 곡` },
} as const

/** 최근 7일 반응 점수: 고유 청취자 × 1 + 완주 × 2 + 좋아요 × 3 */
export function engagementScore(track: Track): number {
  const { uniqueListeners7d, completes7d, likes7d } = track.stats
  return uniqueListeners7d + completes7d * 2 + likes7d * 3
}

/** 전체 인기 점수 (기간 상관없이): 루프 수 + 좋아요 × 3 */
export function popularityScore(track: Track): number {
  return track.stats.loops + track.stats.likes * 3
}

/** 급상승 점수. DB가 계산한 값이 없으면(목업 등) 올린 지 7일 안 된 곡의 반응 속도로 대신해요 */
function risingScore(track: Track, now: number): number {
  if (track.risingScore !== undefined) return track.risingScore
  const age = ageHours(track, now)
  return age <= RISING_FALLBACK_HOURS ? engagementScore(track) / Math.pow(age + 2, 1.2) : 0
}

function byGenre(tracks: Track[], genre?: GenreId): Track[] {
  return genre ? tracks.filter((t) => t.genre === genre) : tracks
}

function newerFirst(a: Track, b: Track): number {
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
}

/** 인기순. 점수가 같으면 최근에 올라온 곡이 먼저예요 */
function byPopularity(a: Track, b: Track): number {
  return popularityScore(b) - popularityScore(a) || newerFirst(a, b)
}

/** 최신곡: 최근 30일 안에 나온 곡 중 인기순 */
export function getLatestChart(tracks: Track[], now: number, genre?: GenreId): Track[] {
  return byGenre(tracks, genre)
    .filter((t) => ageHours(t, now) <= RECENT_UPLOAD_DAYS * 24)
    .toSorted(byPopularity)
}

/** 급상승: 올린 날짜와 상관없이, 지금 반응이 평소보다 빠르게 늘고 있는 곡 */
export function getRisingChart(tracks: Track[], now: number, genre?: GenreId): Track[] {
  return byGenre(tracks, genre)
    .map((t) => ({ t, score: risingScore(t, now) }))
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score || newerFirst(a.t, b.t))
    .map(({ t }) => t)
}

/** 랭크: 기간 상관없이 전체 인기순 */
export function getRankingChart(tracks: Track[], genre?: GenreId): Track[] {
  return byGenre(tracks, genre).toSorted(byPopularity)
}

/** 홈 화면에 필요한 차트를 한 번에 불러와요 */
export async function getHomeCharts(genre?: GenreId) {
  // 현재 시각은 요청마다 달라서, 미리 만들어 두지 않고 요청 때 계산해요
  await io()
  const now = Date.now()
  // Supabase가 연결되지 않은 개발 환경에서만 목업 곡을 보여줘요
  const tracks = (await fetchChartTracks()) ?? getMockTracks(now)
  return {
    now,
    rising: getRisingChart(tracks, now, genre).slice(0, 6),
    ranking: getRankingChart(tracks, genre).slice(0, 10),
    latest: getLatestChart(tracks, now, genre).slice(0, 10),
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
  const tracks = (await fetchChartTracks()) ?? getMockTracks(now)
  const chart =
    kind === "rising"
      ? getRisingChart(tracks, now, genre)
      : kind === "ranking"
        ? getRankingChart(tracks, genre)
        : getLatestChart(tracks, now, genre)
  return { now, tracks: chart.slice(0, limit) }
}
