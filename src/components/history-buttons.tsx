"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"

/** 브라우저 Navigation API (Chrome·Edge·컴퓨터 앱). 없는 브라우저는 버튼을 늘 켜 둬요 */
type NavigationLike = EventTarget & { canGoBack: boolean; canGoForward: boolean }

function getNavigation(): NavigationLike | undefined {
  return (window as unknown as { navigation?: NavigationLike }).navigation
}

const buttonClass =
  "grid size-9 place-items-center rounded-full bg-muted text-foreground/80 backdrop-blur-xl transition-[background-color,color,scale] hover:bg-foreground/16 hover:text-foreground active:scale-90 disabled:opacity-35 disabled:hover:bg-muted"

/** 컴퓨터 화면 위쪽: 뒤로·앞으로 (컴퓨터 앱에는 브라우저 버튼이 없어서 꼭 필요해요) */
export function HistoryButtons({ className }: { className?: string }) {
  const router = useRouter()
  const t = useT().chrome
  const [can, setCan] = useState({ back: true, forward: true })

  useEffect(() => {
    const nav = getNavigation()
    if (!nav) return
    // 항상 다음 틱에 맞춰요. currententrychange 는 Next 라우터가 useInsertionEffect 안에서
    // history.pushState 를 부르는 순간 바로 와서, 거기서 setState 하면 React 오류가 나요
    const sync = () =>
      queueMicrotask(() => setCan({ back: nav.canGoBack, forward: nav.canGoForward }))
    sync()
    nav.addEventListener("currententrychange", sync)
    return () => nav.removeEventListener("currententrychange", sync)
  }, [])

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <button type="button" onClick={() => router.back()} disabled={!can.back} aria-label={t.back} title={t.back} className={buttonClass}>
        <ChevronLeft className="size-[18px]" />
      </button>
      <button
        type="button"
        onClick={() => router.forward()}
        disabled={!can.forward}
        aria-label={t.forward}
        title={t.forward}
        className={buttonClass}
      >
        <ChevronRight className="size-[18px]" />
      </button>
    </div>
  )
}
