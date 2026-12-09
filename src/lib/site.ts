/**
 * 사이트 주소. 공유 미리보기 주소에 써요.
 * 1) NEXT_PUBLIC_SITE_URL (도메인을 연결하면 여기에)
 * 2) Vercel이 자동으로 넣어주는 운영 주소 (xxx.vercel.app)
 * 3) 개발 중에는 localhost
 */
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000")
).replace(/\/+$/, "")

/** 없는 페이지일 때 화면과 탭 제목에 쓰는 문구 */
export const NOT_FOUND_TITLE = "페이지를 찾을 수 없어요"

/**
 * 주소 두 개를 나눠 써요.
 * - sonnely.app: 소개·다운로드 페이지 ((site)/welcome 을 첫 화면으로 보여 줘요, src/proxy.ts)
 * - app.sonnely.app: 플레이어 (웹 사용자와 컴퓨터 앱이 여는 곳)
 */
export const LANDING_HOST = "sonnely.app"
export const APP_ORIGIN = "https://app.sonnely.app"

/**
 * 소개 페이지에서 플레이어로 가는 링크 앞부분.
 * 운영에서는 app.sonnely.app 으로, 개발·미리보기에서는 같은 주소("/")로 가요. 서버에서만 읽어요.
 */
export const appHref = (path = "/") => (process.env.VERCEL_ENV === "production" ? APP_ORIGIN : "") + path
