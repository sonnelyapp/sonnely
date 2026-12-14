import "server-only"

import { GUARD_HEADER } from "./guard-header"
import { hasDesktopSession, isAllowedAppRequest } from "./request-guard"

export { hasDesktopSession, isAllowedAppRequest }

/** 우리 검사가 막았다는 표시. 브라우저는 이걸 보고 Apple 로그인 오류로 치지 않아요 */
const guardHeaders = { [GUARD_HEADER]: "1" }

export function forbiddenOriginResponse(): Response {
  return Response.json({ error: "허용되지 않은 요청이에요" }, { status: 403, headers: guardHeaders })
}

export function forbiddenDesktopResponse(): Response {
  return Response.json({ error: "컴퓨터 앱에서만 쓸 수 있어요" }, { status: 403, headers: guardHeaders })
}

/** Origin·데스크톱 세션을 검사하고, 막아야 하면 403 Response 를 돌려요 */
export function denyAppleApiAccess(request: Request): Response | null {
  if (!isAllowedAppRequest(request)) return forbiddenOriginResponse()
  if (!hasDesktopSession(request)) return forbiddenDesktopResponse()
  return null
}
