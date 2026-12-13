"use client"

import { X } from "lucide-react"

import { useT } from "@/lib/i18n/locale"
import { useAppleMusic } from "./apple-music-provider"

/**
 * 연결해 두었던 Apple Music이 끊기면 화면 위쪽에 뜨는 알림.
 * 끊기면 곡이 30초 미리듣기로 바뀌고 보관함이 안 열려서, 왜 그런지 바로 알 수 있게 해요.
 * 재생 화면(z-60) 위에서도 보이게 z-[80]이에요.
 */
export function ConnectionLostNotice() {
  const { connectionLost, reconnect, dismissConnectionLost } = useAppleMusic()
  const t = useT().apple
  if (!connectionLost) return null
  return (
    <div
      role="alert"
      className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[80] flex justify-center px-4"
    >
      <div className="pointer-events-auto flex max-w-full animate-in items-center gap-3 rounded-full bg-foreground py-1.5 pr-1.5 pl-4 text-sm text-background shadow-xl duration-200 fade-in slide-in-from-top-2">
        <p className="min-w-0 truncate font-semibold">{t.disconnected}</p>
        <button
          type="button"
          onClick={() => void reconnect()}
          className="shrink-0 rounded-full bg-background px-3 py-1.5 text-xs font-bold text-foreground transition-opacity hover:opacity-85"
        >
          {t.reconnect}
        </button>
        <button
          type="button"
          onClick={dismissConnectionLost}
          aria-label={t.dismiss}
          className="-ml-1 grid size-7 shrink-0 place-items-center rounded-full text-background/70 transition-colors hover:text-background"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  )
}
