import "server-only"

import { GUARD_HEADER } from "./guard-header"
import { hasDesktopSession, isAllowedAppRequest } from "./request-guard"

/** The header tells the browser that we refused, so it does not take this 403 for a broken Apple login */
function refuse(error: string): Response {
  return Response.json({ error }, { status: 403, headers: { [GUARD_HEADER]: "1" } })
}

/** Checks the Origin and the desktop session. Returns the refusal, or null when the request may go on */
export function denyAppleApiAccess(request: Request): Response | null {
  if (!isAllowedAppRequest(request)) return refuse("허용되지 않은 요청이에요")
  if (!hasDesktopSession(request)) return refuse("컴퓨터 앱에서만 쓸 수 있어요")
  return null
}
