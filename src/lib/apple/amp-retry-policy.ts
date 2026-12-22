export const WEB_PLAYER_REFRESH_COOLDOWN_MS = 60 * 1000
export const WEB_PLAYER_SCRAPE_FAILURE_BACKOFF_MS = 5 * 60 * 1000

export function isWithinCooldown(now: number, since: number | null, duration: number): boolean {
  return since !== null && now - since < duration
}

/** A cached token can still be sent until it actually expires, even inside the refresh margin. */
export function usableCachedWebPlayerToken(
  entry: { token: string; expiresAt: number } | null,
  now: number
): string | null {
  if (entry && entry.expiresAt > now) return entry.token
  return null
}

export function shouldRetryWithWebPlayerToken(
  status: number,
  previousToken: string,
  refreshedToken: string
): boolean {
  return (status === 401 || status === 403) && previousToken !== refreshedToken
}
