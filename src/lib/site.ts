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
