"use client"

import { ArrowRight, Download, Laptop, Monitor, Smartphone } from "lucide-react"

import { cn } from "@/lib/utils"
import { DESKTOP_DOWNLOADS, type DesktopOs } from "@/lib/downloads"

import { useDevice } from "./device"

const bigButton =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-semibold transition-colors"
const primary = cn(bigButton, "bg-primary text-primary-foreground hover:bg-primary/85")
const secondary = cn(bigButton, "border bg-background hover:bg-muted")

/** 첫 화면 버튼: 쓰는 컴퓨터에 맞는 설치 파일을 크게, 휴대폰이면 웹에서 열기를 크게 */
export function HeroActions({ webHref }: { webHref: string }) {
  const device = useDevice()
  const os: DesktopOs | null = device === "windows" || device === "mac" ? device : null
  const other = os === "windows" ? "mac" : "windows"

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-3">
        {os ? (
          <a href={DESKTOP_DOWNLOADS[os].href} className={primary}>
            <Download className="size-5" aria-hidden />
            {DESKTOP_DOWNLOADS[os].name}용 받기
          </a>
        ) : device === null ? (
          // 기기를 알기 전에는 같은 크기의 빈 자리를 둬서 화면이 흔들리지 않게 해요
          <span className={cn(primary, "invisible w-44")} aria-hidden />
        ) : (
          <a href={webHref} className={primary}>
            웹에서 열기
            <ArrowRight className="size-5" aria-hidden />
          </a>
        )}
        {os ? (
          <a href={webHref} className={secondary}>
            웹에서 열기
          </a>
        ) : (
          <a href="#download" className={secondary}>
            컴퓨터 앱 보기
          </a>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        {os ? (
          <>
            무료 · {DESKTOP_DOWNLOADS[os].size} ·{" "}
            <a href="#download" className="underline underline-offset-4 hover:text-foreground">
              {DESKTOP_DOWNLOADS[other].name}용도 있어요
            </a>
          </>
        ) : device === "mobile" ? (
          "휴대폰에서는 웹으로 들어요 · 컴퓨터 앱은 Windows·Mac용이에요"
        ) : (
          "무료 · Apple Music 구독이 필요해요"
        )}
      </p>
    </div>
  )
}

const OS_ICON = { windows: Monitor, mac: Laptop } as const

/** 아래 다운로드 칸: Windows · Mac · 웹. 쓰는 기기 칸을 테두리로 표시해요 */
export function DownloadCards({ webHref }: { webHref: string }) {
  const device = useDevice()

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {(Object.keys(DESKTOP_DOWNLOADS) as DesktopOs[]).map((os) => {
        const d = DESKTOP_DOWNLOADS[os]
        const Icon = OS_ICON[os]
        return (
          <div
            key={os}
            className={cn(
              "flex flex-col gap-4 rounded-3xl border bg-card p-6",
              device === os && "border-foreground/60 ring-1 ring-foreground/60",
            )}
          >
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-muted">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="font-bold">{d.name}</h3>
                <p className="text-xs text-muted-foreground">
                  {d.detail} · {d.size}
                </p>
              </div>
            </div>
            <a href={d.href} className={cn(device === os ? primary : secondary, "h-11 text-sm")}>
              <Download className="size-4" aria-hidden />
              {d.name}용 받기
            </a>
            <p className="text-xs leading-relaxed text-muted-foreground">{d.firstRun}</p>
          </div>
        )
      })}
      <div
        className={cn(
          "flex flex-col gap-4 rounded-3xl border bg-card p-6",
          device === "mobile" && "border-foreground/60 ring-1 ring-foreground/60",
        )}
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-muted">
            <Smartphone className="size-5" aria-hidden />
          </span>
          <div>
            <h3 className="font-bold">웹</h3>
            <p className="text-xs text-muted-foreground">휴대폰·다른 컴퓨터 · 설치 없이</p>
          </div>
        </div>
        <a href={webHref} className={cn(device === "mobile" ? primary : secondary, "h-11 text-sm")}>
          웹에서 열기
          <ArrowRight className="size-4" aria-hidden />
        </a>
        <p className="text-xs leading-relaxed text-muted-foreground">
          브라우저에서 바로 열려요. 따로 설치하지 않아도 돼요.
        </p>
      </div>
    </div>
  )
}
