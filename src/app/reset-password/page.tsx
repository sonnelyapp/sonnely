import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"

import { AuthShell } from "@/components/auth/auth-shell"
import { ResetPasswordForm } from "@/components/auth/email-forms"
import { buttonVariants } from "@/components/ui/button"
import { getCurrentUser } from "@/lib/supabase/server"

export const metadata: Metadata = { title: "새 비밀번호 만들기" }

/** 메일의 재설정 링크를 누르면 /auth/callback을 거쳐 로그인된 상태로 이 페이지에 와요 */
export default function ResetPasswordPage() {
  return (
    <AuthShell title="새 비밀번호 만들기" description="앞으로 로그인할 때 쓸 비밀번호를 입력해 주세요.">
      <Suspense fallback={<div className="h-64 w-full animate-pulse rounded-xl bg-muted/40" />}>
        <ResetPasswordGate />
      </Suspense>
    </AuthShell>
  )
}

async function ResetPasswordGate() {
  const user = await getCurrentUser()
  if (!user) {
    return (
      <div className="flex w-full flex-col items-center gap-4 text-center">
        <p className="text-sm text-muted-foreground">
          재설정 링크가 만료됐거나 잘못된 링크예요. 비밀번호 찾기를 다시 해주세요.
        </p>
        <Link href="/forgot-password" className={buttonVariants({ variant: "outline" })}>
          비밀번호 찾기
        </Link>
      </div>
    )
  }
  return <ResetPasswordForm />
}
