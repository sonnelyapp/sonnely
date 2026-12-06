/**
 * Supabase 연결 정보. .env.local에 값이 없으면 로그인 기능을 꺼두고
 * 나머지 화면(목업 차트 등)은 그대로 동작하게 해요.
 */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ""

export const isSupabaseConfigured = supabaseUrl !== "" && supabaseKey !== ""

/**
 * 사이트 주소. 로그인 후 돌아올 주소, 공유 미리보기 주소에 써요.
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
