import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { Logo } from "@/components/logo"
import { LEGAL } from "@/lib/legal"
import { appHref } from "@/lib/site"

/** 소개·다운로드 페이지 틀 (sonnely.app): 플레이어 없이 로고·웹에서 열기·아래 안내만 */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col break-keep">
      <header className="sticky top-0 z-20 border-b border-transparent bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="Sonnely 소개" className="inline-flex">
            <Logo />
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <a href="#download" className="hidden rounded-full px-3 py-1.5 text-muted-foreground hover:text-foreground sm:block">
              다운로드
            </a>
            <a
              href={appHref()}
              className="inline-flex items-center gap-1 rounded-full border px-3.5 py-1.5 font-medium hover:bg-muted"
            >
              웹에서 열기
              <ArrowRight className="size-3.5" aria-hidden />
            </a>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <nav className="flex gap-4">
            <a href={appHref("/terms")} className="hover:text-foreground">
              이용약관
            </a>
            <a href={appHref("/privacy")} className="font-semibold text-foreground/80 hover:text-foreground">
              개인정보처리방침
            </a>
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
