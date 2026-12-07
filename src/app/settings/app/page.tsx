import { Suspense } from "react"
import type { Metadata } from "next"

import { signOut } from "@/app/login/actions"
import { DeleteAccountRow } from "@/components/profile/delete-account"
import { SettingsTabs } from "@/components/profile/settings-tabs"
import { SettingsList, SettingsRow } from "@/components/settings/settings-ui"
import { ThemeSetting } from "@/components/theme/theme-setting"
import { getCurrentUser } from "@/lib/supabase/server"

export const metadata: Metadata = { title: "앱 설정", robots: { index: false } }

/** 설정 > 앱: 화면 모드는 로그인 없이도 바꿀 수 있고, 계정 묶음은 로그인했을 때만 보여요 */
export default function AppSettingsPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">설정</h1>
      <SettingsTabs active="app" />
      <SettingsList>
        <ThemeSetting />
      </SettingsList>
      <Suspense fallback={null}>
        <AccountGroup />
      </Suspense>
    </div>
  )
}

async function AccountGroup() {
  const user = await getCurrentUser()
  if (!user) return null
  return (
    <SettingsList>
      <form action={signOut}>
        <SettingsRow label="로그아웃" type="submit" />
      </form>
      <DeleteAccountRow handle={user.handle} />
    </SettingsList>
  )
}
