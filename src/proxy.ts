import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

import { isSupabaseConfigured, supabaseKey, supabaseUrl } from "@/lib/supabase/config"

/**
 * 모든 요청 전에 로그인 세션을 확인하고, 만료가 가까우면 갱신해서 쿠키에 다시 써요.
 * (서버 컴포넌트는 쿠키를 쓸 수 없어서 이 일을 여기서 해요)
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  if (!isSupabaseConfigured) return response

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        )
        // 로그인 쿠키가 담긴 응답은 캐시되면 안 돼요 (다른 사람에게 보일 수 있음)
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value))
      },
    },
  })

  // getClaims를 불러야 세션 확인과 갱신이 일어나요. 이 사이에 다른 코드를 넣지 마세요.
  await supabase.auth.getClaims()

  return response
}

export const config = {
  // 이미지, 폰트 같은 정적 파일은 건너뛰어요
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|mp3)$).*)",
  ],
}
