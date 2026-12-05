import type { Metadata } from "next"

import { AuthShell } from "@/components/auth/auth-shell"
import { SignUpForm } from "@/components/auth/email-forms"

export const metadata: Metadata = { title: "회원가입" }

export default function SignUpPage() {
  return (
    <AuthShell
      title="loop 회원가입"
      description="이메일로 가입하고 내 첫 곡을 올려보세요."
    >
      <SignUpForm />
    </AuthShell>
  )
}
