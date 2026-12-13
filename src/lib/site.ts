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

/** 없는 페이지일 때 화면에 쓰는 문구 */
export const NOT_FOUND_TITLE = "Page Not Found"

/** 없는 페이지일 때 탭 제목 (탭 제목은 영어로 둬요) */
export const NOT_FOUND_TAB_TITLE = "Page Not Found"

/**
 * 주소 두 개를 나눠 써요 (src/proxy.ts).
 * - sonnely.app: 소개·다운로드 페이지와 약관 ((site) 묶음, 첫 화면은 /welcome 영어 · /welcome/ko 한국어)
 * - app.sonnely.app: 플레이어. 컴퓨터 앱 안에서만 열려요. 브라우저로 오면 sonnely.app 으로 보내요
 */
export const LANDING_HOST = "sonnely.app"
export const LANDING_ORIGIN = `https://${LANDING_HOST}`
export const APP_HOST = "app.sonnely.app"

/** 공개 코드 저장소 (소개 페이지 위·아래에 링크) */
export const SOURCE_URL = "https://github.com/sonnelyapp/sonnely"

/** 컴퓨터 앱이 처음 열 때 붙이는 표시(?from=desktop)를 받으면 이 쿠키를 남겨요 */
export const DESKTOP_COOKIE = "sonnely-desktop"

/** 소개 페이지에도 있는 주소 (플레이어 주소로 와도 소개 쪽으로 보내요) */
export const LANDING_PATHS = ["/privacy", "/terms"]

/**
 * 플레이어에서 약관 같은 소개 쪽 페이지로 가는 링크.
 * 운영에서는 sonnely.app 으로 (컴퓨터 앱에서는 기본 브라우저로 열려요), 개발·미리보기에서는 같은 주소로 가요.
 */
export const landingHref = (path: string) => (process.env.VERCEL_ENV === "production" ? LANDING_ORIGIN : "") + path

/**
 * 소개 페이지 첫 화면 주소. 영어가 기본(/), 한국어는 /ko 예요.
 * 운영(sonnely.app)에서는 proxy 가 / → /welcome, /ko → /welcome/ko 로 보여 줘요.
 * 개발·미리보기에서는 / 가 플레이어라서 /welcome 주소를 그대로 써요.
 */
export const landingPath = (lang: "en" | "ko") =>
  (process.env.VERCEL_ENV === "production" ? "" : "/welcome") + (lang === "ko" ? "/ko" : "") || "/"
