import type { Metadata } from "next"
import { Expand, GalleryHorizontal, Keyboard, Library, MicVocal, Radio } from "lucide-react"

import { latestDesktopVersion } from "@/lib/desktop-version"
import { LANDING_ORIGIN } from "@/lib/site"

import { LANDING_COPY, type Lang } from "./copy"
import { DownloadCards, HeroActions } from "./download-actions"
import { Equalizer } from "./equalizer"
import { SiteFooter, SiteHeader } from "./site-chrome"

const FEATURE_ICONS = {
  lyrics: MicVocal,
  immersive: Expand,
  shelf: GalleryHorizontal,
  library: Library,
  radio: Radio,
  desktop: Keyboard,
} as const

/** 운영 주소: 영어는 sonnely.app, 한국어는 sonnely.app/ko (/welcome 은 안에서만 쓰는 주소) */
const CANONICAL: Record<Lang, string> = { en: LANDING_ORIGIN, ko: `${LANDING_ORIGIN}/ko` }

export function landingMetadata(lang: Lang): Metadata {
  const t = LANDING_COPY[lang].meta
  return {
    title: { absolute: t.title },
    description: t.description,
    alternates: { canonical: CANONICAL[lang], languages: { en: CANONICAL.en, ko: CANONICAL.ko } },
  }
}

/** sonnely.app 첫 화면: 소개 + 컴퓨터 앱 받기. 영어(기본)와 한국어가 같은 틀을 써요 */
export async function LandingPage({ lang }: { lang: Lang }) {
  // 지금 받을 수 있는 앱 버전. 새 버전을 내면 10분 안에 바뀌어요
  const version = await latestDesktopVersion()
  const t = LANDING_COPY[lang]
  const other: Lang = lang === "en" ? "ko" : "en"

  return (
    // 문서 전체(<html lang="ko">)는 플레이어와 같이 써서, 영어 페이지는 여기서 말을 알려 줘요
    <div lang={lang} className="flex flex-1 flex-col">
      <SiteHeader lang={lang} switchLang={other} />
      <main className="flex-1">
        <section className="mx-auto flex max-w-4xl flex-col items-center gap-7 px-5 pt-16 pb-14 text-center md:pt-24">
          <Equalizer />
          <h1 className="text-5xl leading-[1.08] font-extrabold tracking-tight text-balance md:text-7xl">
            {t.hero.title[0]}
            <br />
            {t.hero.title[1]}
          </h1>
          <p className="max-w-xl text-lg text-balance text-muted-foreground">{t.hero.sub}</p>
          <HeroActions lang={lang} version={version} />
        </section>

        <section className="mx-auto max-w-5xl border-t px-5 py-24">
          <h2 className="mb-10 text-center text-3xl font-extrabold tracking-tight">{t.featuresTitle}</h2>
          <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(FEATURE_ICONS) as (keyof typeof FEATURE_ICONS)[]).map((key) => {
              const Icon = FEATURE_ICONS[key]
              const { title, text } = t.features[key]
              return (
                <div key={key} className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-muted">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-bold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section id="download" className="scroll-mt-20 border-t bg-muted/40">
          <div className="mx-auto max-w-5xl px-5 py-20">
            <h2 className="text-center text-3xl font-extrabold tracking-tight">{t.download.title}</h2>
            <p className="mt-3 mb-10 text-center text-muted-foreground">{t.download.sub}</p>
            <DownloadCards lang={lang} version={version} />
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 py-20">
          <h2 className="mb-6 text-2xl font-extrabold tracking-tight">{t.faqTitle}</h2>
          <div className="divide-y border-y">
            {t.faq.map(({ q, a }) => (
              <details key={q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {q}
                  <span className="text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} />
    </div>
  )
}
