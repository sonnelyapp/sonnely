import type { Metadata, Viewport } from "next"
import { Geist_Mono } from "next/font/google"
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css"
import "./globals.css"

import { AppleMusicProvider } from "@/components/apple/apple-music-provider"
import { BottomTabs } from "@/components/bottom-tabs"
import { PlayerBar } from "@/components/player/player-bar"
import { PlayerProvider } from "@/components/player/player-provider"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { SiteSidebar } from "@/components/sidebar/site-sidebar"
import { ThemeWatcher } from "@/components/theme/theme-mode"
import { siteUrl } from "@/lib/site"
import { THEME_COLORS, THEME_SCRIPT } from "@/lib/theme-script"

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

const DESCRIPTION = "Apple Music을 연결해서 차트, 검색, 내 보관함을 예쁜 재생 화면으로 듣는 음악 플레이어"

export const metadata: Metadata = {
  // 공유 미리보기(카카오톡, X 등)에 쓰는 이미지·주소의 기준
  metadataBase: new URL(siteUrl),
  title: {
    default: "Sonnely — Apple Music을 더 즐겁게",
    template: "%s | Sonnely",
  },
  description: DESCRIPTION,
  openGraph: {
    siteName: "Sonnely",
    locale: "ko_KR",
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme 은 아래 스크립트가 첫 화면 전에 붙여서, 서버 HTML과 달라도 괜찮아요
    <html lang="ko" className={`${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <ThemeWatcher />
        {/* MusicKit(재생·Apple ID 연결)을 앱 전체가 같이 써요 */}
        <AppleMusicProvider>
          <PlayerProvider>
            {/* 컴퓨터 화면: 왼쪽 메뉴 + 오른쪽 본문. 휴대폰: 본문만 (메뉴는 아래 탭) */}
            <div className="flex flex-1">
              <SiteSidebar />
              <div className="flex min-w-0 flex-1 flex-col">
                <SiteHeader />
                <main className="flex-1">{children}</main>
                <SiteFooter />
              </div>
            </div>
            <PlayerBar />
            <BottomTabs />
          </PlayerProvider>
        </AppleMusicProvider>
      </body>
    </html>
  )
}
