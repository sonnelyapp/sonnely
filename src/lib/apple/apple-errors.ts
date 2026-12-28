function errorName(error: unknown): string {
  if (error && typeof error === "object" && "name" in error) return String((error as { name: unknown }).name)
  return ""
}

function errorText(error: unknown): string {
  if (error instanceof Error) return `${error.name} ${error.message}`
  return String(error)
}

/** Trouble on Apple's side that often passes if we ask again in a moment */
export function isTransientAppleError(error: unknown): boolean {
  const name = errorName(error)
  if (name === "SERVER_ERROR" || name === "SERVICE_UNAVAILABLE" || name === "NETWORK_ERROR") return true
  return /\b(500|502|503|504)\b/.test(errorText(error))
}

/** The user token is missing, expired or refused */
export function isAppleAuthError(error: unknown): boolean {
  const name = errorName(error)
  // A 403 from our own request check has nothing to do with the Apple login (me-client PROXY_FORBIDDEN)
  if (name === "PROXY_FORBIDDEN") return false
  if (
    name === "ACCESS_DENIED" ||
    name === "UNAUTHORIZED_ERROR" ||
    name === "AUTHORIZATION_ERROR" ||
    name === "TOKEN_EXPIRED"
  ) {
    return true
  }
  return /\b(401|403)\b/.test(errorText(error))
}

/** Apple answers 404 for lists that are only empty, such as the tracks of a new playlist */
export function isAppleNotFoundError(error: unknown): boolean {
  if (error && typeof error === "object" && "status" in error && (error as { status: unknown }).status === 404) {
    return true
  }
  if (errorName(error) === "NOT_FOUND") return true
  return /\b404\b/.test(errorText(error))
}
