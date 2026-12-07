import type { GenreId } from "./genres"

export type Artist = {
  id: string
  name: string
  handle: string
  /** 프로필 사진. 없으면 이름 첫 글자로 보여줘요 */
  avatarUrl?: string
}

/** 차트 점수 계산에 쓰는 최근 7일 반응 지표 */
export type TrackStats = {
  /** 누적 루프 수 (같은 사람은 곡당 하루 1회만 인정) */
  loops: number
  likes: number
  uniqueListeners7d: number
  /** 끝까지 들은 횟수 */
  completes7d: number
  likes7d: number
}

export type Track = {
  id: string
  title: string
  artist: Artist
  genre: GenreId
  durationSec: number
  /** ISO 문자열 */
  createdAt: string
  /** 실제 음원 주소. 없으면 플레이어가 재생을 흉내만 내요 (목업 단계) */
  audioUrl?: string
  /** 커버 이미지 주소. 없으면 그라데이션으로 보여줘요 */
  coverUrl?: string
  /** 커버 이미지가 없을 때 그라데이션 색을 정하는 값 (0~360) */
  coverHue: number
  description?: string
  /** 파형 막대 높이 (0~1) */
  waveform?: number[]
  /** 신고로 숨겨진 곡 (올린 본인에게만 보여요) */
  hidden?: boolean
  stats: TrackStats
  /**
   * 급상승 점수 (최근 48시간 반응 − 그 전 7일의 48시간 평균). 차트를 불러올 때만 채워요.
   * 없으면 올린 지 얼마 안 된 곡의 반응 속도로 대신 계산해요.
   */
  risingScore?: number
}
