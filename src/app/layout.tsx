import type { Metadata, Viewport } from "next"
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css"
import "./globals.css"

import { ThemeWatcher } from "@/components/theme/theme-mode"
import { siteUrl } from "@/lib/site"
import { THEME_COLORS, THEME_SCRIPT } from "@/lib/theme-script"

const DESCRIPTION = "A music player that connects to Apple Music for charts, search, and your library, with a beautiful Now Playing screen"

export const metadata: Metadata = {
  // 공유 미리보기(카카오톡, X 등)에 쓰는 이미지·주소의 기준
  metadataBase: new URL(siteUrl),
  title: {
    // 탭 제목은 이름만 (사용자 요청, 2026-12-10). 화면마다 "앨범 이름 | Sonnely"처럼 붙어요
    default: "Sonnely",
    template: "%s | Sonnely",
  },
  description: DESCRIPTION,
  openGraph: {
    siteName: "Sonnely",
    locale: "en_US",
    type: "website",
    description: DESCRIPTION,
  },
}

// 휴대폰 브라우저 위쪽 막대 색을 화면 바탕색과 맞춰요 (라이트/다크를 직접 고르면 ThemeWatcher가 바꿔요)
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
}

/**
 * 모든 화면이 함께 쓰는 바탕: 테마·글꼴·공유 미리보기 정보만 둬요.
 * 플레이어 화면(왼쪽 메뉴·재생 막대)은 (player)/layout.tsx, 소개 페이지는 (site)/layout.tsx 와 src/components/landing 에 있어요.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme 은 아래 스크립트가 첫 화면 전에 붙여서, 서버 HTML과 달라도 괜찮아요
    <html lang="ko" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <ThemeWatcher />
        {children}
      </body>
    </html>
  )
}
