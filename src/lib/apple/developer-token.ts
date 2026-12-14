/**
 * 브라우저 MusicKit 의 개발자 토큰을 언제 새로 받을지 정해요.
 * 토큰은 6시간짜리라 (lib/apple/token.ts), 맥을 재운 채로 두면 금방 지나요.
 * 시간 계산만 두어서 테스트할 수 있게 했어요.
 */

/** 만료 전 이만큼 남으면 새로 받아요. 서버는 30분 남을 때부터 새 토큰을 만들어서, 그보다 짧게 둬요 */
export const MAX_REFRESH_MARGIN_MS = 20 * 60 * 1000

/** 아무리 짧아도 이만큼은 기다려요 (요청이 줄줄이 이어지지 않게) */
export const MIN_REFRESH_DELAY_MS = 10 * 1000

/** /api/apple-music/token 이 expiresIn 을 주지 않을 때 쓰는 남은 수명 (초) */
const FALLBACK_EXPIRES_IN_SEC = 30 * 60

export type DeveloperTokenResponse = {
  token: string
  /** 만료 시각 (ms, 서버 시계) */
  expiresAt?: number
  /** 남은 초 */
  expiresIn?: number
}

/**
 * 토큰을 받은 시각(이 기기 시계)과 남은 수명으로 새로 받을 시각을 정해요.
 * 서버가 준 expiresAt 대신 남은 초를 써서, 이 기기 시계가 틀려도 맞게 돼요.
 * 남은 수명의 1/4 과 20분 중 짧은 쪽을 남기고 새로 받아요.
 */
export function refreshTimeFor(receivedAt: number, expiresInSec: number | undefined): number {
  const seconds =
    typeof expiresInSec === "number" && Number.isFinite(expiresInSec) && expiresInSec > 0
      ? expiresInSec
      : FALLBACK_EXPIRES_IN_SEC
  const lifetime = seconds * 1000
  const margin = Math.min(MAX_REFRESH_MARGIN_MS, lifetime / 4)
  return receivedAt + Math.max(MIN_REFRESH_DELAY_MS, lifetime - margin)
}

/** 새로 받을 때가 됐는지. 컴퓨터가 잠들면 타이머가 멈춰서, 깨어났을 때 이걸로 다시 봐요 */
export function isRefreshDue(refreshAt: number, now: number): boolean {
  return now >= refreshAt
}
