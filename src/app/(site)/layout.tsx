import Link from "next/link"
import { Download } from "lucide-react"

import { Logo } from "@/components/logo"
import { LEGAL } from "@/lib/legal"

/** 소개·다운로드 페이지와 약관 틀 (sonnely.app): 플레이어 없이 로고·다운로드·아래 안내만 */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col break-keep">
      <header className="sticky top-0 z-20 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="Sonnely 소개" className="inline-flex">
            <Logo />
          </Link>
          <Link
            href="/#download"
            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium hover:bg-muted"
          >
            <Download className="size-3.5" aria-hidden />
            다운로드
          </Link>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <nav className="flex gap-4">
            <Link href="/terms" className="hover:text-foreground">
              이용약관
            </Link>
            <Link href="/privacy" className="font-semibold text-foreground/80 hover:text-foreground">
              개인정보처리방침
            </Link>
            <a href={`mailto:${LEGAL.contactEmail}`} className="hover:text-foreground">
              문의
            </a>
          </nav>
          <p>
            © {LEGAL.serviceName} · Apple과 제휴하지 않은 서비스예요. Apple Music은 Apple Inc.의 상표예요.
          </p>
        </div>
      </footer>
    </div>
  )
}
