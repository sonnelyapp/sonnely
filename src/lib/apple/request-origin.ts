import "server-only"

import { APP_HOST, LANDING_HOST, siteUrl } from "@/lib/site"

/**
 * Apple Music API 프록시를 우리 앱(또는 로컬·미리보기)에서만 부르게 해요.
 * Origin 이 있으면 허용 목록과 맞춰요. 없으면 Sec-Fetch-Site / Referer 로만 받아요.
 * (curl 등으로 토큰을 긁는 걸 줄이려는 용도. DRM·로그인을 막지는 않아요.)
 */
export function isAllowedAppRequest(request: Request): boolean {
  const origin = request.headers.get("origin")?.trim()
  if (origin) return isAllowedOrigin(origin)

  const site = request.headers.get("sec-fetch-site")?.toLowerCase()
  if (site === "same-origin" || site === "none") return true

  const referer = request.headers.get("referer")?.trim()
  if (referer) {
    try {
      return isAllowedOrigin(new URL(referer).origin)
    } catch {
      return false
    }
  }

  // 로컬·단위 호출. 운영에서는 Origin/Referer 없는 익명 긁기를 거절해요.
  return process.env.NODE_ENV === "development"
}

export function forbiddenOriginResponse(): Response {
  return Response.json({ error: "허용되지 않은 요청이에요" }, { status: 403 })
}

function isAllowedOrigin(origin: string): boolean {
  let url: URL
  try {
    url = new URL(origin)
  } catch {
    return false
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false

  const host = url.host.toLowerCase()
  if (host === APP_HOST || host === LANDING_HOST || host === `www.${LANDING_HOST}`) return true
  if (host === "localhost:3000" || host === "127.0.0.1:3000") return true

  for (const candidate of envOrigins()) {
    if (sameOrigin(url, candidate)) return true
  }

  return false
}

function sameOrigin(a: URL, b: URL): boolean {
  return a.protocol === b.protocol && a.host.toLowerCase() === b.host.toLowerCase()
}

function envOrigins(): URL[] {
  const raw = [
    siteUrl,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : "",
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "",
  ]
  const out: URL[] = []
  for (const value of raw) {
    if (!value) continue
    try {
      out.push(new URL(value))
    } catch {
      // 잘못된 env 는 건너뛰어요
    }
  }
  return out
}
