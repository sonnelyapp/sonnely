"use server"

import { redirect } from "next/navigation"

import { siteUrl } from "@/lib/supabase/config"
import { createClient } from "@/lib/supabase/server"

// 카카오는 Supabase 설정을 마치면 다시 추가해요 (로그인 페이지의 KAKAO_LOGIN_ENABLED도 함께)
const PROVIDERS = ["google"] as const
type Provider = (typeof PROVIDERS)[number]

function isProvider(value: unknown): value is Provider {
  return PROVIDERS.includes(value as Provider)
}

/** 로그인 후 돌아갈 주소. 다른 사이트로 튕겨 나가지 않게 우리 사이트 안의 경로만 허용 */
function safeNextPath(value: FormDataEntryValue | null): string {
  const path = typeof value === "string" ? value : "/"
  return path.startsWith("/") && !path.startsWith("//") ? path : "/"
}

export async function signInWithProvider(formData: FormData) {
  const provider = formData.get("provider")
  const next = safeNextPath(formData.get("next"))
  if (!isProvider(provider)) redirect("/login?error=provider")

  const supabase = await createClient()
  if (!supabase) redirect("/login?error=not_configured")

  const callback = new URL("/auth/callback", siteUrl)
  callback.searchParams.set("next", next)

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: callback.toString() },
  })
  if (error || !data.url) redirect("/login?error=oauth")

  // 카카오/구글 로그인 화면으로 이동
  redirect(data.url)
}

export async function signOut() {
  const supabase = await createClient()
  await supabase?.auth.signOut()
  redirect("/")
}
