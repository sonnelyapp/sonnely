import type { Metadata } from "next"
import { ComingSoon } from "@/components/coming-soon"

export const metadata: Metadata = { title: "로그인" }

export default function LoginPage() {
  return <ComingSoon title="로그인" description="카카오, 구글 로그인이 곧 열려요." />
}
