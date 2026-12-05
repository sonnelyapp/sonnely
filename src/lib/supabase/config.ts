/**
 * Supabase 연결 정보. .env.local에 값이 없으면 로그인 기능을 꺼두고
 * 나머지 화면(목업 차트 등)은 그대로 동작하게 해요.
 */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ""

export const isSupabaseConfigured = supabaseUrl !== "" && supabaseKey !== ""

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
