"use server"

import { redirect } from "next/navigation"

import { siteUrl } from "@/lib/supabase/config"
import { createClient } from "@/lib/supabase/server"
import { type AuthFormState, PASSWORD_MIN_LENGTH } from "./form-state"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Supabase 에러 코드를 사용자에게 보여줄 문장으로 바꿔요 */
function toMessage(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return "이메일 또는 비밀번호가 맞지 않아요."
    case "email_not_confirmed":
      return "아직 이메일 인증을 하지 않았어요. 메일함에서 인증 링크를 눌러주세요."
    case "user_already_exists":
    case "email_exists":
      return "이미 가입된 이메일이에요. 로그인해 주세요."
    case "weak_password":
      return "비밀번호가 너무 쉬워요. 더 길고 복잡하게 만들어 주세요."
    case "email_address_invalid":
      return "사용할 수 없는 이메일 주소예요."
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "요청이 너무 많아요. 잠시 후 다시 시도해 주세요."
    case "same_password":
      return "이전과 다른 비밀번호를 입력해 주세요."
    default:
      return "문제가 생겼어요. 잠시 후 다시 시도해 주세요."
  }
}

function text(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === "string" ? value.trim() : ""
}

/** 비밀번호는 앞뒤 공백도 그대로 써요 */
function rawText(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === "string" ? value : ""
}

function safeNextPath(value: string): string {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/"
}

function callbackUrl(next: string): string {
  const url = new URL("/auth/callback", siteUrl)
  url.searchParams.set("next", next)
  return url.toString()
}

const NOT_CONFIGURED: AuthFormState = { error: "아직 로그인 서버가 연결되지 않았어요." }

export async function signInWithEmail(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const email = text(formData, "email")
  const password = rawText(formData, "password")
  const next = safeNextPath(text(formData, "next"))
  const fields = { email }

  if (!EMAIL_PATTERN.test(email) || password === "") {
    return { error: "이메일과 비밀번호를 입력해 주세요.", fields }
  }

  const supabase = await createClient()
  if (!supabase) return { ...NOT_CONFIGURED, fields }

  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return { error: toMessage(error.code), fields }

  redirect(next)
}

export async function signUpWithEmail(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const displayName = text(formData, "displayName")
  const email = text(formData, "email")
  const password = rawText(formData, "password")
  const passwordConfirm = rawText(formData, "passwordConfirm")
  const fields = { email, displayName }

  if (displayName.length < 1 || displayName.length > 30) {
    return { error: "닉네임은 1~30자로 입력해 주세요.", fields }
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { error: "올바른 이메일 주소를 입력해 주세요.", fields }
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { error: `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상으로 만들어 주세요.`, fields }
  }
  if (password !== passwordConfirm) {
    return { error: "비밀번호 확인이 일치하지 않아요.", fields }
  }

  const supabase = await createClient()
  if (!supabase) return { ...NOT_CONFIGURED, fields }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // 프로필 자동 생성 트리거가 이 이름을 닉네임으로 써요
      data: { name: displayName },
      emailRedirectTo: callbackUrl("/"),
    },
  })
  if (error) return { error: toMessage(error.code), fields }

  // 이메일 인증을 끈 프로젝트라면 바로 로그인된 상태예요
  if (data.session) redirect("/")

  return {
    success: `${email}로 인증 메일을 보냈어요. 메일의 링크를 누르면 가입이 끝나요.`,
    fields,
  }
}

export async function requestPasswordReset(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const email = text(formData, "email")
  const fields = { email }
  if (!EMAIL_PATTERN.test(email)) {
    return { error: "올바른 이메일 주소를 입력해 주세요.", fields }
  }

  const supabase = await createClient()
  if (!supabase) return { ...NOT_CONFIGURED, fields }

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: callbackUrl("/reset-password"),
  })
  // 가입 여부를 알려주지 않으려고, 요청 제한 외의 에러는 성공과 같은 문구를 보여줘요
  if (error && error.code?.startsWith("over_")) {
    return { error: toMessage(error.code), fields }
  }

  return {
    success: "가입된 이메일이라면 비밀번호 재설정 링크를 보냈어요. 메일함을 확인해 주세요.",
    fields,
  }
}

export async function updatePassword(
  _prev: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const password = rawText(formData, "password")
  const passwordConfirm = rawText(formData, "passwordConfirm")

  if (password.length < PASSWORD_MIN_LENGTH) {
    return { error: `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상으로 만들어 주세요.` }
  }
  if (password !== passwordConfirm) {
    return { error: "비밀번호 확인이 일치하지 않아요." }
  }

  const supabase = await createClient()
  if (!supabase) return NOT_CONFIGURED

  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) {
    return { error: "재설정 링크가 만료됐어요. 비밀번호 찾기를 다시 해주세요." }
  }

  const { error } = await supabase.auth.updateUser({ password })
  if (error) return { error: toMessage(error.code) }

  redirect("/")
}
