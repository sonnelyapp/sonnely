import { AppleMusicProvider } from "@/components/apple/apple-music-provider"
import { ConnectionLostNotice } from "@/components/apple/connection-lost-notice"
import { BottomTabs } from "@/components/bottom-tabs"
import { KeyboardShortcuts } from "@/components/player/keyboard-shortcuts"
import { PlayerBar } from "@/components/player/player-bar"
import { PlayerProvider } from "@/components/player/player-provider"
import { SleepTimer } from "@/components/player/sleep-timer"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { SiteSidebar } from "@/components/sidebar/site-sidebar"
import { ListeningRecorder } from "@/components/stats/listening-recorder"
import { preload } from "react-dom"
import { isAppleMusicConfigured } from "@/lib/apple/token"
import { LocaleWatcher } from "@/lib/i18n/locale"
import { LOCALE_SCRIPT } from "@/lib/i18n/locale-script"

const MUSICKIT_SCRIPT_URL = "https://js-cdn.music.apple.com/musickit/v3/musickit.js"

/** 플레이어 화면 틀 (app.sonnely.app): Apple Music 연결 + 왼쪽 메뉴 + 재생 막대 */
export default function PlayerLayout({ children }: LayoutProps<"/">) {
  if (isAppleMusicConfigured) preload(MUSICKIT_SCRIPT_URL, { as: "script" })

  return (
    <AppleMusicProvider>
      <link rel="preconnect" href="https://js-cdn.music.apple.com" />
      <link rel="preconnect" href="https://play.itunes.apple.com" crossOrigin="anonymous" />
      <link rel="preconnect" href="https://aod-ssl.itunes.apple.com" crossOrigin="anonymous" />
      {/* <html lang> 을 고른 말로 (첫 화면 전에). 소개 페이지는 따로라 플레이어 화면에서만 붙여요 */}
      <script dangerouslySetInnerHTML={{ __html: LOCALE_SCRIPT }} />
      <LocaleWatcher />
      <PlayerProvider>
        <ListeningRecorder />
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
        <KeyboardShortcuts />
        <SleepTimer />
        <ConnectionLostNotice />
        <BottomTabs />
      </PlayerProvider>
    </AppleMusicProvider>
  )
}
