import type { MetadataRoute } from "next"

import { siteUrl } from "@/lib/supabase/config"

/** 검색엔진 안내: 차트·곡·아티스트 페이지는 수집하고, 로그인·설정 화면은 빼요 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/auth/",
        "/login",
        "/signup",
        "/forgot-password",
        "/reset-password",
        "/settings/",
        "/upload",
        "/admin/",
        "/library",
        "/notifications",
      ],
    },
    host: siteUrl,
  }
}
