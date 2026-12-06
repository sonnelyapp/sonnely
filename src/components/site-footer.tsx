import Link from "next/link"

import { LEGAL } from "@/lib/legal"

export function SiteFooter() {
  return (
    // 하단 플레이어에 가리지 않도록 아래 여백
    <footer className="border-t pb-28">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <nav className="flex gap-4">
          <Link href="/terms" className="hover:text-foreground">
            이용약관
          </Link>
          {/* 개인정보처리방침은 눈에 잘 띄게 표시해야 해요 */}
          <Link href="/privacy" className="font-semibold text-foreground/80 hover:text-foreground">
            개인정보처리방침
          </Link>
        </nav>
        <p>© {LEGAL.serviceName}</p>
      </div>
    </footer>
  )
}
