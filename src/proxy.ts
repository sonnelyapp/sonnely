import { NextResponse, type NextRequest } from "next/server"

import { APP_HOST, DESKTOP_COOKIE, LANDING_HOST, LANDING_ORIGIN, LANDING_PATHS } from "@/lib/site"

const YEAR = 60 * 60 * 24 * 365

/**
 * 주소에 따라 나눠요. localhost·미리보기 주소는 건드리지 않아요 (개발할 때는 브라우저로 플레이어를 봐요).
 *
 * sonnely.app (소개·다운로드)
 * - 첫 화면(/)은 /welcome(영어), /ko 는 /welcome/ko(한국어)를 보여 줘요. 약관은 그대로, 그 밖의 주소는 첫 화면으로 보내요.
 *
 * app.sonnely.app (플레이어, 컴퓨터 앱에서만)
 * - 컴퓨터 앱은 켤 때 ?from=desktop 을 붙여 열어요 (desktop/dist/index.html). 그러면 쿠키를 남기고 표시를 지워요.
 * - 쿠키가 없으면(브라우저) sonnely.app 으로 보내요. 막는 장치가 아니라 앱을 받게 안내하는 거예요.
 */
export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "")
  const { pathname, searchParams } = request.nextUrl

  if (host === LANDING_HOST || host === `www.${LANDING_HOST}`) {
    if (pathname === "/") return NextResponse.rewrite(new URL("/welcome", request.url))
    if (pathname === "/ko") return NextResponse.rewrite(new URL("/welcome/ko", request.url))
    if (LANDING_PATHS.includes(pathname) || pathname.startsWith("/.well-known/")) return NextResponse.next()
    return NextResponse.redirect(new URL("/", request.url))
  }

  if (host === APP_HOST) {
    if (searchParams.get("from") === "desktop") {
      const clean = request.nextUrl.clone()
      clean.searchParams.delete("from")
      const response = NextResponse.redirect(clean)
      response.cookies.set(DESKTOP_COOKIE, "1", { maxAge: YEAR, path: "/", sameSite: "lax", secure: true, httpOnly: true })
      return response
    }
    if (!request.cookies.has(DESKTOP_COOKIE)) {
      // 앱 스플래시(dist/index.html)가 no-cors 로 살아 있는지 볼 때:
      // 랜딩(sonnely.app)으로 307 하면 CSP connect-src 에 랜딩이 없어 fetch 가 실패하고
      // "Sonnely에 연결할 수 없어요"에 갇혀요 (Windows·Mac 둘 다). HTML 문서 이동만 보내요.
      const accept = request.headers.get("accept") ?? ""
      const mode = request.headers.get("sec-fetch-mode")?.toLowerCase()
      if (mode === "no-cors" || !accept.includes("text/html")) {
        return new NextResponse(null, { status: 204 })
      }
      return NextResponse.redirect(LANDING_ORIGIN + (LANDING_PATHS.includes(pathname) ? pathname : "/"))
    }
  }

  return NextResponse.next()
}

export const config = {
  // API, Next 정적 파일, 아이콘·공유 이미지·robots 는 건드리지 않아요
  matcher: ["/((?!api/|_next/|icon|apple-icon|opengraph-image|robots\\.txt).*)"],
}
