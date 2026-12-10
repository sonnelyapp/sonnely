import { APP_HOST, DESKTOP_COOKIE, LANDING_HOST, siteUrl } from "../site"

/**
 * Apple Music API 를 부를 수 있는 요청인지 (Origin / Referer / Sec-Fetch-Site).
 * 소개 페이지(sonnely.app) Origin 은 허용하지 않아요 — 플레이어·로컬·미리보기만.
 */
export function isAllowedAppRequest(request: Request): boolean {
  const origin = request.headers.get("origin")?.trim()
  if (origin) return isAllowedApiOrigin(origin)

  const site = request.headers.get("sec-fetch-site")?.toLowerCase()
  if (site === "same-origin" || site === "none") {
    const referer = request.headers.get("referer")?.trim()
    if (referer) {
      try {
        return isAllowedApiOrigin(new URL(referer).origin)
      } catch {
        return false
      }
    }
    // same-origin 인데 Referer 가 없으면 호스트를 모름. 운영에서는 거절.
    return !isProductionRuntime()
  }

  const referer = request.headers.get("referer")?.trim()
  if (referer) {
    try {
      return isAllowedApiOrigin(new URL(referer).origin)
    } catch {
      return false
    }
  }

  return process.env.NODE_ENV === "development"
}

/**
 * 운영(Vercel production)에서는 컴퓨터 앱이 남긴 데스크톱 쿠키가 있을 때만 API 허용.
 * 로컬·Preview 는 브라우저로 테스트할 수 있게 통과해요.
 */
export function hasDesktopSession(request: Request): boolean {
  if (!isProductionRuntime()) return true
  const cookie = request.headers.get("cookie") ?? ""
  return cookieHas(cookie, DESKTOP_COOKIE, "1")
}

export function isAllowedApiOrigin(origin: string): boolean {
  let url: URL
  try {
    url = new URL(origin)
  } catch {
    return false
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false

  const host = url.host.toLowerCase()
  if (isLandingHost(host)) return false
  if (host === APP_HOST) return true
  if (host === "localhost:3000" || host === "127.0.0.1:3000") return true

  for (const candidate of envApiOrigins()) {
    if (sameOrigin(url, candidate)) return true
  }

  return false
}

export function isProductionRuntime(): boolean {
  return process.env.VERCEL_ENV === "production"
}

function isLandingHost(host: string): boolean {
  return host === LANDING_HOST || host === `www.${LANDING_HOST}`
}

function sameOrigin(a: URL, b: URL): boolean {
  return a.protocol === b.protocol && a.host.toLowerCase() === b.host.toLowerCase()
}

function cookieHas(header: string, name: string, value: string): boolean {
  for (const part of header.split(";")) {
    const [rawKey, ...rest] = part.split("=")
    const key = rawKey?.trim()
    if (key !== name) continue
    return rest.join("=").trim() === value
  }
  return false
}

function envApiOrigins(): URL[] {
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
      const url = new URL(value)
      if (isLandingHost(url.host.toLowerCase())) continue
      out.push(url)
    } catch {
      // 잘못된 env 는 건너뛰어요
    }
  }
  return out
}
