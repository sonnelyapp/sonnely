import type { MetadataRoute } from "next"

import { siteUrl } from "@/lib/site"

/** 검색엔진 안내: 차트·앨범·아티스트 페이지는 수집하고, 내 보관함·설정 화면은 빼요 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/settings", "/library", "/playlist/p."],
    },
    host: siteUrl,
  }
}
