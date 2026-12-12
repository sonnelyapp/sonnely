"use client"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { ConnectPrompt } from "@/components/apple/connect-prompt"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** 연결은 돼 있는데 토큰이 거절됐을 때 */
export function LibraryAuthExpired() {
  return (
    <ConnectPrompt
      title="Apple Music 연결이 끊겼어요"
      description="다시 연결하면 보관함을 불러올 수 있어요."
    />
  )
}

/** 보관함 목록·앨범을 못 불러왔을 때. framed 는 보관함 탭의 점선 상자예요 */
export function LibraryLoadError({ retry, framed = false }: { retry: () => void; framed?: boolean }) {
  const { reconnect } = useAppleMusic()
  return (
    <div
      className={cn(
        "flex flex-col items-center text-center text-sm text-muted-foreground",
        framed ? "rounded-xl border border-dashed px-6 py-16" : "gap-3 py-16"
      )}
    >
      <p>보관함을 불러오지 못했어요. 연결이 깨졌거나 Apple Music이 잠시 응답하지 않을 수 있어요.</p>
      <div className={cn("flex flex-wrap items-center justify-center gap-2", framed && "mt-4")}>
        <button type="button" onClick={retry} className={buttonVariants({ size: "sm", className: "rounded-full" })}>
          다시 시도
        </button>
        <button
          type="button"
          onClick={() => void reconnect()}
          className={buttonVariants({ size: "sm", variant: "outline", className: "rounded-full" })}
        >
          다시 연결
        </button>
      </div>
    </div>
  )
}
