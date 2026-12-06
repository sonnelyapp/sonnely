import Link from "next/link"

/** 로그인·가입 버튼 아래에 붙는 동의 안내 */
export function LegalNotice({ action }: { action: string }) {
  return (
    <p className="text-center text-xs leading-relaxed text-muted-foreground">
      {action} 만 14세 이상이며{" "}
      <Link href="/terms" className="underline hover:text-foreground">
        이용약관
      </Link>
      에 동의하고{" "}
      <Link href="/privacy" className="underline hover:text-foreground">
        개인정보처리방침
      </Link>
      을 확인한 것으로 봐요.
    </p>
  )
}
