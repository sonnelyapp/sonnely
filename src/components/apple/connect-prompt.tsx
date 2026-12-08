"use client"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useAppleMusic } from "./apple-music-provider"

/** Apple ID 연결을 권하는 카드. 서버에 키가 없으면(가입 전) 준비 중이라고만 알려요 */
export function ConnectPrompt({
  title = "Apple Music을 연결해 주세요",
  description = "Apple ID로 연결하면 내 보관함과 플레이리스트를 보고, 곡을 끝까지 들을 수 있어요.",
  compact = false,
}: {
  title?: string
  description?: string
  compact?: boolean
}) {
  const { status, connect } = useAppleMusic()

  if (status === "unavailable" || status === "error") {
    return (
      <div className={cn("flex flex-col gap-2 rounded-2xl bg-muted/50 text-sm", compact ? "p-4" : "items-center px-6 py-14 text-center")}>
        <p className="font-semibold">
          {status === "unavailable" ? "Apple Music 연결 준비 중이에요" : "Apple Music을 불러오지 못했어요"}
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {status === "unavailable" ? "곧 내 보관함을 여기서 볼 수 있어요." : "새로고침해 주세요."}
        </p>
      </div>
    )
  }

  return (
    <div className={cn("flex flex-col gap-3 rounded-2xl bg-muted/50 text-sm", compact ? "p-4" : "items-center px-6 py-14 text-center")}>
      <p className={cn("font-semibold", !compact && "text-base")}>{title}</p>
      <p className={cn("leading-relaxed text-muted-foreground", compact ? "text-xs" : "max-w-sm")}>{description}</p>
      <button
        type="button"
        onClick={() => void connect()}
        disabled={status === "loading"}
        className={buttonVariants({ size: "sm", className: "w-max rounded-full" })}
      >
        Apple Music 연결
      </button>
    </div>
  )
}
