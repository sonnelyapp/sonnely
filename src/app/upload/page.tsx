import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { UploadForm } from "@/components/upload/upload-form"
import { isR2Configured } from "@/lib/r2"
import { getCurrentUser } from "@/lib/supabase/server"

export const metadata: Metadata = { title: "곡 올리기" }

export default function UploadPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight">곡 올리기</h1>
        <p className="text-muted-foreground">
          올리는 즉시 최신곡 차트에 올라가요. 반응이 좋으면 급상승, 랭크까지 올라갈 수 있어요.
        </p>
      </div>
      <Suspense fallback={<div className="h-[600px] animate-pulse rounded-xl bg-muted/40" />}>
        <UploadGate />
      </Suspense>
    </div>
  )
}

async function UploadGate() {
  if (!isR2Configured) {
    return (
      <Notice>음원 저장소(Cloudflare R2)를 연결하면 곡을 올릴 수 있어요. docs/setup-r2.md를 참고해 주세요.</Notice>
    )
  }

  const user = await getCurrentUser()
  if (!user) {
    return (
      <Notice>
        곡을 올리려면 로그인이 필요해요.
        <Link
          href="/login?next=/upload"
          className={buttonVariants({ className: "mt-4" })}
        >
          로그인하기
        </Link>
      </Notice>
    )
  }

  return <UploadForm />
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
      {children}
    </div>
  )
}
