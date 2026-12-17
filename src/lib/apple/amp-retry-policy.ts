export const WEB_PLAYER_REFRESH_COOLDOWN_MS = 60 * 1000
export const WEB_PLAYER_SCRAPE_FAILURE_BACKOFF_MS = 5 * 60 * 1000

export function isWithinCooldown(now: number, since: number | null, duration: number): boolean {
  return since !== null && now - since < duration
}

export function shouldRetryWithWebPlayerToken(
  status: number,
  previousToken: string,
  refreshedToken: string
): boolean {
  return (status === 401 || status === 403) && previousToken !== refreshedToken
}
