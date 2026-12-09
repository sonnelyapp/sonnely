import { NextResponse, type NextRequest } from "next/server"

import { APP_ORIGIN, LANDING_HOST } from "@/lib/site"

/**
 * sonnely.app 으로 들어오면:
 * - 첫 화면(/)은 소개·다운로드 페이지(/welcome)를 보여 줘요
 * - 그 밖의 주소(예전 앨범·플레이리스트 링크)는 같은 경로의 app.sonnely.app 으로 보내요
 * app.sonnely.app, 미리보기, localhost 는 그대로 플레이어예요.
 */
export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "")
  if (host !== LANDING_HOST && host !== `www.${LANDING_HOST}`) return NextResponse.next()

  const { pathname, search } = request.nextUrl
  if (pathname === "/") return NextResponse.rewrite(new URL("/welcome", request.url))
  if (pathname === "/welcome") return NextResponse.redirect(new URL("/", request.url))
  // 잘 굳으면 308(영구)로 바꿔도 돼요. 지금은 되돌리기 쉽게 임시(307)로 보내요
  return NextResponse.redirect(`${APP_ORIGIN}${pathname}${search}`)
}

export const config = {
  // API, Next 정적 파일, 아이콘·공유 이미지·robots 는 건드리지 않아요
  matcher: ["/((?!api/|_next/|icon|apple-icon|opengraph-image|robots\\.txt).*)"],
}
