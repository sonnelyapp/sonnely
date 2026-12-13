"use client"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { ConnectPrompt } from "@/components/apple/connect-prompt"
import { buttonVariants } from "@/components/ui/button"
import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"

/** 연결은 돼 있는데 토큰이 거절됐을 때 */
export function LibraryAuthExpired() {
  const t = useT().library
  return <ConnectPrompt title={t.disconnectedTitle} description={t.disconnectedNote} />
}

/** 보관함 목록·앨범을 못 불러왔을 때. framed 는 보관함 탭의 점선 상자예요 */
export function LibraryLoadError({ retry, framed = false }: { retry: () => void; framed?: boolean }) {
  const { reconnect } = useAppleMusic()
  const t = useT().library
  return (
    <div
      className={cn(
        "flex flex-col items-center text-center text-sm text-muted-foreground",
        framed ? "rounded-xl border border-dashed px-6 py-16" : "gap-3 py-16"
      )}
    >
      <p>{t.loadFailed}</p>
      <div className={cn("flex flex-wrap items-center justify-center gap-2", framed && "mt-4")}>
        <button type="button" onClick={retry} className={buttonVariants({ size: "sm", className: "rounded-full" })}>
          {t.retry}
        </button>
        <button
          type="button"
          onClick={() => void reconnect()}
          className={buttonVariants({ size: "sm", variant: "outline", className: "rounded-full" })}
        >
          {t.reconnect}
        </button>
      </div>
    </div>
  )
}
