import type { Metadata } from "next"

import { AppleMusicSetting } from "@/components/apple/apple-music-setting"
import { AutoplaySetting } from "@/components/player/autoplay"
import { ShortcutsSetting } from "@/components/player/keyboard-shortcuts"
import { SleepTimerSetting } from "@/components/player/sleep-timer"
import { AppVersionSetting } from "@/components/settings/app-version"
import { CloseToTraySetting } from "@/components/settings/close-to-tray"
import { DiscordPresenceSetting } from "@/components/settings/discord-presence"
import { LanguageSetting } from "@/components/settings/language-setting"
import { ListeningRecord } from "@/components/settings/listening-record"
import { SettingsList, SettingsTitle } from "@/components/settings/settings-ui"
import { ThemeSetting } from "@/components/theme/theme-setting"

export const metadata: Metadata = { title: "Settings", robots: { index: false } }

export default function SettingsPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-10">
      <SettingsTitle />
      <SettingsList>
        <ThemeSetting />
        <LanguageSetting />
      </SettingsList>
      <AutoplaySetting />
      <ListeningRecord />
      <SleepTimerSetting />
      <CloseToTraySetting />
      <DiscordPresenceSetting />
      <AppleMusicSetting />
      <ShortcutsSetting />
      <AppVersionSetting />
    </div>
  )
}
