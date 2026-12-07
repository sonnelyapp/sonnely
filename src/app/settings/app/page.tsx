import type { Metadata } from "next"

import { SettingsTabs } from "@/components/profile/settings-tabs"
import { ThemeSetting } from "@/components/theme/theme-setting"

export const metadata: Metadata = { title: "앱 설정", robots: { index: false } }

/** 설정 > 앱: 이 기기에 저장되는 설정이라 로그인하지 않아도 바꿀 수 있어요 */
export default function AppSettingsPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">설정</h1>
      <SettingsTabs active="app" />
      <div className="overflow-hidden rounded-2xl border bg-card dark:border-transparent">
        <ThemeSetting />
      </div>
    </div>
  )
}
