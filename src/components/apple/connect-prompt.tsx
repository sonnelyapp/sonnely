"use client"

import { buttonVariants } from "@/components/ui/button"
import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"
import { useAppleMusic } from "./apple-music-provider"

/** Apple ID 연결을 권하는 카드. 서버에 키가 없으면(가입 전) 준비 중이라고만 알려요 */
export function ConnectPrompt({
  title,
  description,
  compact = false,
}: {
  title?: string
  description?: string
  compact?: boolean
}) {
  const { status, connect } = useAppleMusic()
  const t = useT().apple
  const heading = title ?? t.connectTitle
  const note = description ?? t.connectNote

  if (status === "unavailable" || status === "error") {
    return (
      <div className={cn("flex flex-col gap-2 rounded-3xl bg-muted/50 text-sm", compact ? "p-4" : "items-center px-6 py-20 text-center")}>
        <p className="font-semibold">
          {status === "unavailable" ? t.preparing : t.loadFailed}
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {status === "unavailable" ? t.librarySoon : t.refresh}
        </p>
      </div>
    )
  }

  return (
    <div className={cn("flex flex-col gap-3 rounded-3xl bg-muted/50 text-sm", compact ? "p-4" : "items-center px-6 py-20 text-center")}>
      <p className={cn("font-semibold", !compact && "text-xl font-bold tracking-tight")}>{heading}</p>
      <p className={cn("leading-relaxed text-muted-foreground", compact ? "text-xs" : "max-w-sm")}>{note}</p>
      <button
        type="button"
        onClick={() => void connect()}
        disabled={status === "loading"}
        className={buttonVariants({ size: compact ? "sm" : "lg", className: cn("w-max rounded-full", !compact && "mt-2 h-11 px-6 font-bold") })}
      >
        {t.connect}
      </button>
    </div>
  )
}
