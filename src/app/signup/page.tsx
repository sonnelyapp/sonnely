import type { Metadata } from "next"

import { AuthShell } from "@/components/auth/auth-shell"
import { SignUpForm } from "@/components/auth/email-forms"

export const metadata: Metadata = { title: "회원가입" }

export default function SignUpPage() {
  return (
    <AuthShell
      showcase
      title="Loop에 오신 걸 환영해요"
      description="가입하면 바로 곡을 듣고 모을 수 있어요. 직접 만든 곡은 아티스트로 등록한 뒤 올릴 수 있어요."
    >
      <SignUpForm />
    </AuthShell>
  )
}
