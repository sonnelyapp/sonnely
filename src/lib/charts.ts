/**
 * 차트 계산 규칙.
 * 지금은 목업 데이터로 계산하고, 나중에는 같은 규칙을 DB 예약 작업으로 옮겨요.
 */
import type { GenreId } from "./genres"
import { MOCK_TRACKS } from "./mock-data"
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
export function getLatestChart(genre?: GenreId, tracks: Track[] = MOCK_TRACKS): Track[] {
  return byGenre(tracks, genre).toSorted(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
}

/** 급상승: 7일 이내 곡 중 나이에 비해 반응이 빠른 곡. 오래될수록 점수가 줄어요 */
export function getRisingChart(
  genre?: GenreId,
  tracks: Track[] = MOCK_TRACKS,
  now: number = Date.now()
): Track[] {
  const score = (t: Track) => engagementScore(t) / Math.pow(ageHours(t, now) + 2, 1.2)
  return byGenre(tracks, genre)
    .filter((t) => ageHours(t, now) <= RISING_WINDOW_HOURS)
    .toSorted((a, b) => score(b) - score(a))
}

/** 홈 화면에 필요한 차트를 한 번에 불러와요. 나중에 DB 조회로 바뀌는 자리 */
export async function getHomeCharts(genre?: GenreId) {
  const now = Date.now()
  return {
    now,
    rising: getRisingChart(genre, MOCK_TRACKS, now).slice(0, 6),
    ranking: getRankingChart(genre).slice(0, 10),
    latest: getLatestChart(genre).slice(0, 10),
  }
}

/** 랭크: 최근 7일 반응 점수 순 (주간 종합) */
export function getRankingChart(genre?: GenreId, tracks: Track[] = MOCK_TRACKS): Track[] {
  return byGenre(tracks, genre).toSorted((a, b) => engagementScore(b) - engagementScore(a))
}
