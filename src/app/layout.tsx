import type { Metadata } from "next"
import { Geist_Mono } from "next/font/google"
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css"
import "./globals.css"

import { PlayerBar } from "@/components/player/player-bar"
import { PlayerProvider } from "@/components/player/player-provider"
import { SiteHeader } from "@/components/site-header"

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: {
    default: "Loop — 무명도 차트에 오르는 곳",
    template: "%s | Loop",
  },
  description: "누구나 자작곡을 올리고, 최신곡에서 급상승, 랭크까지 올라가는 음악 플랫폼",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`dark ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <PlayerProvider>
          <SiteHeader />
          {/* 하단 플레이어에 가리지 않도록 아래 여백 */}
          <main className="flex-1 pb-28">{children}</main>
          <PlayerBar />
        </PlayerProvider>
      </body>
    </html>
  )
}
