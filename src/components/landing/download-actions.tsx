"use client"

import { Download, Laptop, Monitor, Smartphone } from "lucide-react"

import { cn } from "@/lib/utils"
import { DESKTOP_DOWNLOADS, type DesktopOs } from "@/lib/downloads"

import { useDevice } from "./device"

const bigButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-semibold transition-colors"
const primary = cn(bigButton, "bg-primary text-primary-foreground hover:bg-primary/85")
const secondary = cn(bigButton, "border bg-background hover:bg-muted")

/** 첫 화면 버튼: 쓰는 컴퓨터에 맞는 설치 파일을 크게. 휴대폰·다른 기기면 두 가지를 다 보여 줘요 */
export function HeroActions() {
  const device = useDevice()
  const os: DesktopOs | null = device === "windows" || device === "mac" ? device : null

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
              {DESKTOP_DOWNLOADS[os].name}용 받기
            </a>
            <a href="#download" className={secondary}>
              {DESKTOP_DOWNLOADS[os === "windows" ? "mac" : "windows"].name}용
            </a>
          </>
        ) : (
          (Object.keys(DESKTOP_DOWNLOADS) as DesktopOs[]).map((key) => (
            <a key={key} href={DESKTOP_DOWNLOADS[key].href} className={secondary}>
              <Download className="size-5" aria-hidden />
              {DESKTOP_DOWNLOADS[key].name}용
            </a>
          ))
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {device === "mobile"
          ? "지금은 컴퓨터(Windows·Mac) 앱만 있어요 · 휴대폰 앱은 준비 중이에요"
          : `무료 · ${os ? DESKTOP_DOWNLOADS[os].size + " · " : ""}Apple Music 구독이 필요해요`}
      </p>
    </div>
  )
}

const OS_ICON = { windows: Monitor, mac: Laptop } as const

const card = "flex flex-col gap-4 rounded-3xl border bg-card p-6"
const picked = "border-foreground/60 ring-1 ring-foreground/60"

/** 아래 다운로드 칸: Windows · Mac · 휴대폰(준비 중). 쓰는 기기 칸을 테두리로 표시해요 */
export function DownloadCards() {
  const device = useDevice()

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {(Object.keys(DESKTOP_DOWNLOADS) as DesktopOs[]).map((os) => {
        const d = DESKTOP_DOWNLOADS[os]
        const Icon = OS_ICON[os]
        return (
          <div key={os} className={cn(card, device === os && picked)}>
            <CardHead icon={<Icon className="size-5" aria-hidden />} title={d.name} sub={`${d.detail} · ${d.size}`} />
            <a href={d.href} className={cn(device === os ? primary : secondary, "h-11 text-sm")}>
              <Download className="size-4" aria-hidden />
              {d.name}용 받기
            </a>
            <p className="text-xs leading-relaxed text-muted-foreground">{d.firstRun}</p>
          </div>
        )
      })}
      <div className={cn(card, device === "mobile" && picked)}>
        <CardHead icon={<Smartphone className="size-5" aria-hidden />} title="휴대폰" sub="iPhone · Android" />
        <span className={cn(secondary, "h-11 cursor-default text-sm text-muted-foreground hover:bg-background")}>
          준비 중이에요
        </span>
        <p className="text-xs leading-relaxed text-muted-foreground">
          휴대폰 앱은 만들고 있어요. 지금은 컴퓨터 앱으로 들어 주세요.
        </p>
      </div>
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
