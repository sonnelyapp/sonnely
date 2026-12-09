import Link from "next/link"
import { Download, Languages } from "lucide-react"

import { Logo } from "@/components/logo"
import { LEGAL } from "@/lib/legal"
import { landingPath } from "@/lib/site"

import { LANDING_COPY, type Lang } from "./copy"

const pill = "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium hover:bg-muted"

/**
 * 소개 페이지 위쪽: 로고, (말 바꾸기), 다운로드.
 * switchLang 을 주면 오른쪽 위에 그 말로 바꾸는 버튼을 보여 줘요 (약관은 한국어만 있어서 안 줘요)
 */
export function SiteHeader({ lang, switchLang }: { lang: Lang; switchLang?: Lang }) {
  const t = LANDING_COPY[lang].header
  return (
    <header className="sticky top-0 z-20 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
        <Link href={landingPath(lang)} aria-label={t.home} className="inline-flex">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          {switchLang && (
            <Link href={landingPath(switchLang)} hrefLang={switchLang} aria-label={t.switchAria} className={pill}>
              <Languages className="size-3.5" aria-hidden />
              <span lang={switchLang}>{t.switchLabel}</span>
            </Link>
          )}
          <Link href={`${landingPath(lang)}#download`} className={pill}>
            <Download className="size-3.5" aria-hidden />
            {t.download}
          </Link>
        </div>
      </div>
    </header>
  )
}

/** 소개 페이지 아래: 약관·문의 링크와 Apple 상표 안내. 약관은 한국어만 있어요 */
export function SiteFooter({ lang }: { lang: Lang }) {
  const t = LANDING_COPY[lang].footer
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <nav className="flex gap-4">
          <Link href="/terms" hrefLang="ko" className="hover:text-foreground">
            {t.terms}
          </Link>
          <Link href="/privacy" hrefLang="ko" className="font-semibold text-foreground/80 hover:text-foreground">
            {t.privacy}
          </Link>
          <a href={`mailto:${LEGAL.contactEmail}`} className="hover:text-foreground">
            {t.contact}
          </a>
        </nav>
        <p>
          © {LEGAL.serviceName} · {t.notice}
        </p>
      </div>
    </footer>
  )
}
