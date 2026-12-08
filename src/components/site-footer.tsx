import Link from "next/link"

import { LEGAL } from "@/lib/legal"

export function SiteFooter() {
  return (
    // 플레이어가 나오면 플레이어가 아래에 자리를 따로 만들어요
    <footer className="mt-16 border-t">
      <div className="mx-auto flex max-w-[100rem] flex-col gap-2 px-4 md:px-8 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <nav className="flex gap-4">
          <Link href="/terms" className="hover:text-foreground">
            이용약관
          </Link>
          {/* 개인정보처리방침은 눈에 잘 띄게 표시해야 해요 */}
          <Link href="/privacy" className="font-semibold text-foreground/80 hover:text-foreground">
            개인정보처리방침
          </Link>
        </nav>
        <p>
          © {LEGAL.serviceName} · Apple과 제휴하지 않은 서비스예요. Apple Music은 Apple Inc.의 상표예요.
        </p>
      </div>
    </footer>
  )
}
