"use client"

import { Download, Laptop, Monitor, Smartphone, SquareTerminal } from "lucide-react"

import { cn } from "@/lib/utils"
import { DESKTOP_DOWNLOADS, type DesktopOs } from "@/lib/downloads"

import { LANDING_COPY, type Lang } from "./copy"

import { useDevice } from "./device"

const bigButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-semibold transition-colors"
const primary = cn(bigButton, "bg-primary text-primary-foreground hover:bg-primary/85")
const secondary = cn(bigButton, "border bg-background hover:bg-muted")

/** 첫 화면 버튼: 쓰는 컴퓨터에 맞는 설치 파일을 크게. 휴대폰·다른 기기면 두 가지를 다 보여 줘요 */
export function HeroActions({ lang, version }: { lang: Lang; version: string | null }) {
  const t = LANDING_COPY[lang].download
  const device = useDevice()
  const os: DesktopOs | null = device === "windows" || device === "mac" || device === "linux" ? device : null

  if (device === null) {
    // 기기를 알기 전에는 같은 높이의 빈 자리를 둬서 화면이 흔들리지 않게 해요
    return <div className="h-[4.75rem]" aria-hidden />
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-3">
        {os ? (
          <>
            <a href={DESKTOP_DOWNLOADS[os].href} className={primary}>
              <Download className="size-5" aria-hidden />
              {t.getFor(DESKTOP_DOWNLOADS[os].name)}
            </a>
            <a href="#download" className={secondary}>
              {t.otherFor(DESKTOP_DOWNLOADS[os === "windows" ? "mac" : "windows"].name)}
            </a>
          </>
        ) : (
          (Object.keys(DESKTOP_DOWNLOADS) as DesktopOs[]).map((key) => (
            <a key={key} href={DESKTOP_DOWNLOADS[key].href} className={secondary}>
              <Download className="size-5" aria-hidden />
              {t.getFor(DESKTOP_DOWNLOADS[key].name)}
            </a>
          ))
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {device === "mobile"
          ? t.mobileNote
          : device === "linux"
            ? t.linuxNote
            : t.note(os ? DESKTOP_DOWNLOADS[os].size : null, version)}
      </p>
    </div>
  )
}

const OS_ICON = { windows: Monitor, mac: Laptop, linux: SquareTerminal } as const

const card = "flex flex-col gap-4 rounded-3xl border bg-card p-6"
const picked = "border-foreground/60 ring-1 ring-foreground/60"

/** 아래 다운로드 칸: Windows · Mac · Linux · 휴대폰(준비 중). 쓰는 기기 칸을 테두리로 표시해요 */
export function DownloadCards({ lang, version }: { lang: Lang; version: string | null }) {
  const t = LANDING_COPY[lang].download
  const device = useDevice()

  return (
    <>
      {version && (
        <p className="-mt-6 mb-6 text-center text-sm text-muted-foreground tabular-nums">{t.version(version)}</p>
      )}
      <div className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-2">
        {(Object.keys(DESKTOP_DOWNLOADS) as DesktopOs[]).map((os) => {
          const d = DESKTOP_DOWNLOADS[os]
          const Icon = OS_ICON[os]
          return (
            <div key={os} className={cn(card, device === os && picked)}>
              <CardHead icon={<Icon className="size-5" aria-hidden />} title={d.name} sub={`${t.os[os].detail} · ${d.size}`} />
              <a href={d.href} className={cn(device === os ? primary : secondary, "h-11 text-sm")}>
                <Download className="size-4" aria-hidden />
                {t.getFor(d.name)}
              </a>
              <p className="text-xs leading-relaxed text-muted-foreground">{t.os[os].firstRun}</p>
            </div>
          )
        })}
        <ComingSoonCard icon={Smartphone} copy={t.phone} picked={device === "mobile"} />
      </div>
    </>
  )
}

/** 아직 앱이 없는 기기 칸 (휴대폰): 누를 수 없는 "준비 중" 표시 */
function ComingSoonCard({
  icon: Icon,
  copy,
  picked: isPicked,
}: {
  icon: typeof Smartphone
  copy: { title: string; sub: string; badge: string; text: string }
  picked: boolean
}) {
  return (
    <div className={cn(card, isPicked && picked)}>
      <CardHead icon={<Icon className="size-5" aria-hidden />} title={copy.title} sub={copy.sub} />
      <span className={cn(secondary, "h-11 cursor-default text-sm text-muted-foreground hover:bg-background")}>
        {copy.badge}
      </span>
      <p className="text-xs leading-relaxed text-muted-foreground">{copy.text}</p>
    </div>
  )
}

function CardHead({ icon, title, sub }: { icon: React.ReactNode; title: string; sub: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-11 place-items-center rounded-2xl bg-muted">{icon}</span>
      <div>
        <h3 className="font-bold">{title}</h3>
        <p className="text-xs text-muted-foreground">{sub}</p>
      </div>
    </div>
  )
}
