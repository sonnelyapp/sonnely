"use client"

import { Pause, Play } from "lucide-react"
import { cn } from "@/lib/utils"

/** 커버 위에 얹는 재생 버튼. 재생 중이면 항상 보이고, 아니면 마우스를 올렸을 때 보여요 */
export function PlayOverlay({
  active,
  playing,
  size = "sm",
}: {
  active: boolean
  playing: boolean
  size?: "sm" | "lg"
}) {
  return (
    <span
      className={cn(
        "absolute inset-0 flex items-center justify-center bg-black/45 transition-opacity",
        active ? "opacity-100" : "opacity-0 group-hover/track:opacity-100"
      )}
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg",
          size === "lg" ? "size-12" : "size-7"
        )}
      >
        {active && playing ? (
          <Pause className={cn("fill-current", size === "lg" ? "size-5" : "size-3.5")} />
        ) : (
          <Play
            className={cn("translate-x-px fill-current", size === "lg" ? "size-5" : "size-3.5")}
          />
        )}
      </span>
    </span>
  )
}
