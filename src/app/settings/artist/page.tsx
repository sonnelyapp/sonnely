import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { BadgeCheck, ChartNoAxesColumnIncreasing, Upload } from "lucide-react"

import { ArtistRegisterForm } from "@/components/profile/artist-register-form"
import { SettingsTabs } from "@/components/profile/settings-tabs"
import { buttonVariants } from "@/components/ui/button"
import { fetchMyProfile } from "@/lib/profiles"

export const metadata: Metadata = { title: "아티스트 등록", robots: { index: false } }

export default function ArtistSettingsPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">설정</h1>
      <SettingsTabs active="artist" />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted/40" />}>
        <ArtistGate />
      </Suspense>
    </div>
  )
}

async function ArtistGate() {
  const profile = await fetchMyProfile()
  if (!profile) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
        아티스트로 등록하려면 로그인이 필요해요.
        <Link href="/login?next=/settings/artist" className={buttonVariants({ className: "mt-4" })}>
          로그인하기
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      {profile.isArtist ? (
        <div className="flex items-center gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-4">
          <BadgeCheck className="size-6 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">아티스트로 등록되어 있어요</p>
            <p className="text-sm text-muted-foreground">이름과 대표 장르를 바꿀 수 있어요.</p>
          </div>
          <Link href="/upload" className={buttonVariants({ size: "sm", className: "rounded-full" })}>
            <Upload />곡 올리기
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
          <p className="text-lg font-bold">내 곡을 Loop 차트에 올려 보세요</p>
          <ul className="flex flex-col gap-2.5 text-sm text-muted-foreground">
            <li className="flex gap-2.5">
              <Upload className="size-4 shrink-0 translate-y-0.5 text-primary" />
              등록하면 바로 곡을 올릴 수 있어요. 하루 5곡까지.
            </li>
            <li className="flex gap-2.5">
              <ChartNoAxesColumnIncreasing className="size-4 shrink-0 translate-y-0.5 text-primary" />
              팔로워 수가 아니라 곡에 대한 반응으로 차트에 올라가요.
            </li>
          </ul>
        </div>
      )}

      <ArtistRegisterForm
        name={profile.displayName}
        genre={profile.artistGenre}
        isArtist={profile.isArtist}
      />
    </div>
  )
}
