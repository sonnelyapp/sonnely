import type { Metadata, Viewport } from "next"
import { Geist_Mono } from "next/font/google"
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css"
import "./globals.css"

import { BottomTabs } from "@/components/bottom-tabs"
import { PlayerBar } from "@/components/player/player-bar"
import { PlayerProvider } from "@/components/player/player-provider"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { SiteSidebar } from "@/components/sidebar/site-sidebar"
import { siteUrl } from "@/lib/supabase/config"

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

const DESCRIPTION = "누구나 자작곡을 올리고, 최신곡에서 급상승, 랭크까지 올라가는 음악 플랫폼"

export const metadata: Metadata = {
  // 공유 미리보기(카카오톡, X 등)에 쓰는 이미지·주소의 기준
  metadataBase: new URL(siteUrl),
  title: {
    default: "Loop — 무명도 차트에 오르는 곳",
    template: "%s | Loop",
  },
  description: DESCRIPTION,
  openGraph: {
    siteName: "Loop",
    locale: "ko_KR",
    type: "website",
    description: DESCRIPTION,
  },
}

// 휴대폰 브라우저 위쪽 막대 색을 화면 바탕색과 맞춰요
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafbfc" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0b" },
  ],
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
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
      </body>
    </html>
  )
}
