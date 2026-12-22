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

/**
 * Shares one refresh between concurrent callers.
 * If the refresh fails, every caller receives the unexpired fallback, or the same error when there is none.
 */
export function createSharedRefresh() {
  let pending: Promise<string> | null = null

  return {
    get active() {
      return pending !== null
    },
    run(refresh: () => Promise<string>, fallback: () => string | null): Promise<string> {
      if (pending) return pending
      pending = (async () => {
        try {
          return await refresh()
        } catch (error) {
          const cached = fallback()
          if (cached) return cached
          throw error
        }
      })().finally(() => {
        pending = null
      })
      return pending
    },
  }
}

export function shouldRetryWithWebPlayerToken(
  status: number,
  previousToken: string,
  refreshedToken: string
): boolean {
  return (status === 401 || status === 403) && previousToken !== refreshedToken
}
