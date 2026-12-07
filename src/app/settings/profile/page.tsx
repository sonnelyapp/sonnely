import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"

import { AvatarPicker } from "@/components/profile/avatar-picker"
import { DeleteAccount } from "@/components/profile/delete-account"
import { ProfileForm } from "@/components/profile/profile-form"
import { SettingsTabs } from "@/components/profile/settings-tabs"
import { ThemePicker } from "@/components/theme/theme-picker"
import { buttonVariants } from "@/components/ui/button"
import { fetchMyProfile } from "@/lib/profiles"

export const metadata: Metadata = { title: "프로필 수정", robots: { index: false } }

export default function ProfileSettingsPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">설정</h1>
      <SettingsTabs active="profile" />
      {/* 화면 모드는 로그인하지 않아도 고를 수 있어요 (이 기기에만 저장) */}
      <section aria-labelledby="theme-heading" className="flex flex-col gap-3">
        <div>
          <h2 id="theme-heading" className="text-base font-bold">
            화면 모드
          </h2>
          <p className="text-sm text-muted-foreground">시스템을 고르면 휴대폰·컴퓨터 설정을 따라가요.</p>
        </div>
        <ThemePicker />
      </section>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted/40" />}>
        <ProfileGate />
      </Suspense>
    </div>
  )
}

async function ProfileGate() {
  const profile = await fetchMyProfile()
  if (!profile) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
        프로필을 고치려면 로그인이 필요해요.
        <Link href="/login?next=/settings/profile" className={buttonVariants({ className: "mt-4" })}>
          로그인하기
        </Link>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-8">
      <AvatarPicker avatarUrl={profile.avatarUrl} name={profile.displayName} />
      <ProfileForm
        displayName={profile.displayName}
        handle={profile.handle}
        bio={profile.bio ?? ""}
      />
      <DeleteAccount handle={profile.handle} />
    </div>
  )
}
