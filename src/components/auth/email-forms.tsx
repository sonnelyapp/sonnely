"use client"

import { useActionState } from "react"
import Link from "next/link"

import {
  requestPasswordReset,
  signInWithEmail,
  signUpWithEmail,
  updatePassword,
} from "@/lib/auth/email-actions"
import { initialAuthFormState, PASSWORD_MIN_LENGTH } from "@/lib/auth/form-state"
import { LegalNotice } from "@/components/legal/legal-notice"
import { FormMessage } from "./auth-shell"
import { FormField, SubmitButton } from "./form-field"

export function EmailLoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(signInWithEmail, initialAuthFormState)

  return (
    <form action={action} className="flex w-full flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <FormMessage error={state.error} />
      <FormField
        label="이메일"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.fields?.email}
      />
      <FormField
        label="비밀번호"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <SubmitButton>이메일로 로그인</SubmitButton>
      <div className="flex justify-between text-sm text-muted-foreground">
        <Link href="/forgot-password" className="hover:text-foreground">
          비밀번호를 잊으셨나요?
        </Link>
        <Link href="/signup" className="font-medium text-primary hover:underline">
          회원가입
        </Link>
      </div>
    </form>
  )
}

export function SignUpForm() {
  const [state, action] = useActionState(signUpWithEmail, initialAuthFormState)

  if (state.success) {
    return (
      <div className="flex w-full flex-col gap-4">
        <FormMessage success={state.success} />
        <p className="text-center text-sm text-muted-foreground">
          메일이 안 보이면 스팸함도 확인해 주세요. 링크는 이 브라우저에서 열어야 해요.
        </p>
      </div>
    )
  }

  return (
    <form action={action} className="flex w-full flex-col gap-4">
      <FormMessage error={state.error} />
      <FormField
        label="닉네임"
        name="displayName"
        autoComplete="nickname"
        maxLength={30}
        required
        defaultValue={state.fields?.displayName}
        hint="아티스트 이름으로 보여요. 나중에 바꿀 수 있어요."
      />
      <FormField
        label="이메일"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.fields?.email}
      />
      <FormField
        label="비밀번호"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN_LENGTH}
        required
        hint={`${PASSWORD_MIN_LENGTH}자 이상`}
      />
      <FormField
        label="비밀번호 확인"
        name="passwordConfirm"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN_LENGTH}
        required
      />
      <SubmitButton>가입하기</SubmitButton>
      <LegalNotice action="가입하면" />
      <p className="text-center text-sm text-muted-foreground">
        이미 계정이 있나요?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          로그인
        </Link>
      </p>
    </form>
  )
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, initialAuthFormState)

  return (
    <form action={action} className="flex w-full flex-col gap-4">
      <FormMessage error={state.error} success={state.success} />
      <FormField
        label="가입한 이메일"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.fields?.email}
      />
      <SubmitButton>재설정 링크 받기</SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        <Link href="/login" className="hover:text-foreground">
          로그인으로 돌아가기
        </Link>
      </p>
    </form>
  )
}

export function ResetPasswordForm() {
  const [state, action] = useActionState(updatePassword, initialAuthFormState)

  return (
    <form action={action} className="flex w-full flex-col gap-4">
      <FormMessage error={state.error} />
      <FormField
        label="새 비밀번호"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN_LENGTH}
        required
        hint={`${PASSWORD_MIN_LENGTH}자 이상`}
      />
      <FormField
        label="새 비밀번호 확인"
        name="passwordConfirm"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN_LENGTH}
        required
      />
      <SubmitButton>비밀번호 바꾸기</SubmitButton>
    </form>
  )
}
