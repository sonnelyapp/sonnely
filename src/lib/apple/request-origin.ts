import "server-only"

import { hasDesktopSession, isAllowedAppRequest } from "./request-guard"

export { hasDesktopSession, isAllowedAppRequest }

export function forbiddenOriginResponse(): Response {
  return Response.json({ error: "허용되지 않은 요청이에요" }, { status: 403 })
}

export function forbiddenDesktopResponse(): Response {
  return Response.json({ error: "컴퓨터 앱에서만 쓸 수 있어요" }, { status: 403 })
}

/** Origin·데스크톱 세션을 검사하고, 막아야 하면 403 Response 를 돌려요 */
export function denyAppleApiAccess(request: Request): Response | null {
  if (!isAllowedAppRequest(request)) return forbiddenOriginResponse()
  if (!hasDesktopSession(request)) return forbiddenDesktopResponse()
  return null
}
