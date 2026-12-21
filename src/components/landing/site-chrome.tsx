import Link from "next/link"
import { Download, Languages } from "lucide-react"

import { Logo } from "@/components/logo"
import { LEGAL } from "@/lib/legal"
import { landingPath, SOURCE_URL } from "@/lib/site"

import { LANDING_COPY, type Lang } from "./copy"

const pill = "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium hover:bg-muted"

/** GitHub 로고 (lucide 1.x 에는 브랜드 아이콘이 없어서 직접 그려요) */
function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  )
}

/**
 * 소개 페이지 위쪽: 로고, (말 바꾸기), 다운로드.
 * switchLang 을 주면 오른쪽 위에 그 말로 바꾸는 버튼을 보여 줘요 (약관은 한국어만 있어서 안 줘요)
 */
export function SiteHeader({ lang, switchLang }: { lang: Lang; switchLang?: Lang }) {
  const t = LANDING_COPY[lang].header
  return (
    <header className="sticky top-0 z-20 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-5">
        <Link href={landingPath(lang)} aria-label={t.home} className="inline-flex">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <a href={SOURCE_URL} aria-label={t.source} title={t.source} className={`${pill} px-2.5 max-sm:hidden`}>
            <GitHubMark className="size-4" />
          </a>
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
          <a href={SOURCE_URL} className="hover:text-foreground">
            {t.source}
          </a>
        </nav>
        <p>
          © {LEGAL.serviceName} · {t.notice}
        </p>
      </div>
    </footer>
  )
}
