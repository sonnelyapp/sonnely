import type { Metadata } from "next"

import { AppleMusicSetting } from "@/components/apple/apple-music-setting"
import { AutoplaySetting } from "@/components/player/autoplay"
import { ShortcutsSetting } from "@/components/player/keyboard-shortcuts"
import { SleepTimerSetting } from "@/components/player/sleep-timer"
import { AppVersionSetting } from "@/components/settings/app-version"
import { CloseToTraySetting } from "@/components/settings/close-to-tray"
import { SettingsList } from "@/components/settings/settings-ui"
import { ThemeSetting } from "@/components/theme/theme-setting"

export const metadata: Metadata = { title: "설정", robots: { index: false } }

export default function SettingsPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">설정</h1>
      <SettingsList>
        <ThemeSetting />
      </SettingsList>
      <AutoplaySetting />
      <SleepTimerSetting />
      <CloseToTraySetting />
      <AppleMusicSetting />
      <ShortcutsSetting />
      <AppVersionSetting />
    </div>
  )
}
