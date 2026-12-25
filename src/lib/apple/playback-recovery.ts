import { isAppleAuthError } from "./music-request"

/** Failures that would only repeat. Everything else is treated as a connection problem and retried. */
const PERMANENT = new Set([
  "AGE_VERIFICATION",
  "CONTENT_EQUIVALENT",
  "CONTENT_RESTRICTED",
  "CONTENT_UNAVAILABLE",
  "CONTENT_UNSUPPORTED",
  "DEVICE_LIMIT",
  "GEO_BLOCK",
  "INVALID_ARGUMENTS",
  "MEDIA_DESCRIPTOR",
  "NOT_FOUND",
  "OUTPUT_RESTRICTED",
  "PLAYREADY_CBC_ENCRYPTION_ERROR",
  "QUOTA_EXCEEDED",
  "STREAM_UPSELL",
  "SUBSCRIPTION_ERROR",
  "UNSUPPORTED_ERROR",
  "USER_INTERACTION_REQUIRED",
  "WIDEVINE_CDM_EXPIRED",
  "NotAllowedError",
])

export function playbackErrorName(error: unknown): string {
  const { name, reason } = (error ?? {}) as { name?: unknown; reason?: unknown }
  return String(reason ?? name ?? "")
}

export function isRetryablePlaybackError(error: unknown): boolean {
  return !PERMANENT.has(playbackErrorName(error)) && !isAppleAuthError(error)
}

const RETRY_DELAYS_MS = [300, 2_000, 5_000, 10_000]
/** Past this, music starting on its own would be a surprise */
const GIVE_UP_AFTER_MS = 2 * 60_000

type Options = {
  /** attempt starts at 1 */
  restart: (attempt: number, error: unknown) => void
  onRetrying: () => void
  onGiveUp: (error: unknown) => void
  isOnline: () => boolean
}

/** Restarts playback after a dropped connection a few times, then leaves it to the user. */
export function createPlaybackRecovery({ restart, onRetrying, onGiveUp, isOnline }: Options) {
  let attempts = 0
  let firstFailedAt = 0
  let gaveUp = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let lastError: unknown

  const clear = () => {
    clearTimeout(timer)
    timer = undefined
  }
  const reset = () => {
    clear()
    attempts = 0
    firstFailedAt = 0
    gaveUp = false
  }
  const giveUp = (error: unknown) => {
    clear()
    gaveUp = true
    onGiveUp(error)
  }
  const run = () => {
    clear()
    attempts += 1
    restart(attempts, lastError)
  }

  return {
    failed(error: unknown) {
      // MusicKit reports one failure twice: as an event and as a rejected promise
      if (timer !== undefined || gaveUp) return
      lastError = error
      firstFailedAt ||= Date.now()
      const timeLeft = firstFailedAt + GIVE_UP_AFTER_MS - Date.now()
      if (!isRetryablePlaybackError(error) || attempts >= RETRY_DELAYS_MS.length || timeLeft <= 0) {
        giveUp(error)
        return
      }
      onRetrying()
      timer = isOnline() ? setTimeout(run, RETRY_DELAYS_MS[attempts]) : setTimeout(() => giveUp(error), timeLeft)
    },
    /** The network came back: do not wait out the delay */
    online() {
      if (timer !== undefined) run()
    },
    /** Playback is moving again, or the user started something else */
    reset,
  }
}
