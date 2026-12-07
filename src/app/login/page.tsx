import { Suspense } from "react"
import type { Metadata } from "next"

import { AuthShell, FormDivider, FormMessage } from "@/components/auth/auth-shell"
import { EmailLoginForm } from "@/components/auth/email-forms"
import { LegalNotice } from "@/components/legal/legal-notice"
import { isSupabaseConfigured } from "@/lib/supabase/config"
import { signInWithProvider } from "./actions"

export const metadata: Metadata = { title: "로그인" }

/** 카카오 로그인 사용 여부. Supabase에 카카오를 연결하기 전까지는 꺼둬요 */
const KAKAO_LOGIN_ENABLED = false

const ERROR_MESSAGES: Record<string, string> = {
  not_configured: "아직 로그인 서버가 연결되지 않았어요.",
  oauth: "로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.",
  callback:
    "로그인을 마무리하지 못했어요. 링크가 만료됐거나, 요청한 브라우저와 다른 곳에서 열었을 수 있어요. 다시 시도해 주세요.",
  provider: "지원하지 않는 로그인 방식이에요.",
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthShell
      showcase
      title={
        <>
          무명도 <span className="text-primary">차트</span>에 오르는 곳
        </>
      }
      description="로그인하고 좋아요, 댓글, 플레이리스트로 마음에 드는 곡을 응원해 보세요."
    >
      {!isSupabaseConfigured && (
        <p className="w-full rounded-lg border border-dashed px-4 py-3 text-center text-sm text-muted-foreground">
          로그인 서버(Supabase)를 연결하면 버튼이 켜져요.
        </p>
      )}
      {/* ?error=, ?next= 는 요청마다 달라서 따로 불러와요 */}
      <Suspense fallback={<div className="h-96 w-full animate-pulse rounded-xl bg-muted/40" />}>
        <LoginForms searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  )
}

async function LoginForms({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error, next: nextParam } = await searchParams
  const message = typeof error === "string" ? ERROR_MESSAGES[error] : undefined
  const next =
    typeof nextParam === "string" && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/"

  return (
    <div className="flex w-full flex-col gap-6">
      <FormMessage error={message} />

      <form action={signInWithProvider} className="flex w-full flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <button
          type="submit"
          name="provider"
          value="google"
          disabled={!isSupabaseConfigured}
          className="flex h-12 items-center justify-center gap-2 rounded-xl border border-black/10 bg-white text-[15px] font-semibold text-black/85 transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-40"
        >
          <GoogleIcon />
          Google로 계속하기
        </button>
        {/* 카카오 로그인은 Supabase에 카카오 설정을 마친 뒤 KAKAO_LOGIN_ENABLED를 true로 바꾸면 보여요 */}
        {KAKAO_LOGIN_ENABLED && (
          <button
            type="submit"
            name="provider"
            value="kakao"
            disabled={!isSupabaseConfigured}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#FEE500] text-[15px] font-semibold text-black/85 transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-40"
          >
            <KakaoIcon />
            카카오로 계속하기
          </button>
        )}
      </form>

      <FormDivider label="또는 이메일로" />

      <EmailLoginForm next={next} />

      {/* Google 로그인은 처음이면 그대로 가입돼서, 로그인 화면에도 안내해요 */}
      <LegalNotice action="계속하면" />
    </div>
  )
}

function KakaoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path
        fill="currentColor"
        d="M12 3C6.48 3 2 6.48 2 10.77c0 2.77 1.86 5.2 4.66 6.57l-.95 3.48c-.08.3.26.54.52.37l4.15-2.74c.53.07 1.07.11 1.62.11 5.52 0 10-3.48 10-7.79S17.52 3 12 3Z"
      />
    </svg>
  )
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.77.43 3.45 1.18 4.94l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"
      />
    </svg>
  )
}
