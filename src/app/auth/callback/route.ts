import { NextResponse, type NextRequest } from "next/server"

import { createClient } from "@/lib/supabase/server"

/**
 * 카카오/구글 로그인을 마치면 이 주소로 돌아와요.
 * 받은 code를 로그인 세션으로 바꾼 뒤 원래 보던 페이지로 보내요.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get("code")
  const nextParam = searchParams.get("next") ?? "/"
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/"

  if (code) {
    const supabase = await createClient()
    const { error } = (await supabase?.auth.exchangeCodeForSession(code)) ?? {
      error: new Error("not configured"),
    }
    if (!error) return NextResponse.redirect(new URL(next, origin))
  }

  return NextResponse.redirect(new URL("/login?error=callback", origin))
}
