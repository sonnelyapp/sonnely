import type { Metadata } from "next"

import { AuthShell } from "@/components/auth/auth-shell"
import { ForgotPasswordForm } from "@/components/auth/email-forms"

export const metadata: Metadata = { title: "비밀번호 찾기" }

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="비밀번호 찾기"
      description="가입한 이메일로 비밀번호를 다시 만들 수 있는 링크를 보내드려요."
    >
      <ForgotPasswordForm />
    </AuthShell>
  )
}
