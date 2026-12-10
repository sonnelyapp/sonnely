"use client"

import { LoaderCircle, Pause, Play } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * 커버 위에 얹는 재생 버튼. 재생 중이면 항상 보이고, 아니면 마우스를 올렸을 때 보여요.
 * bare: 트랙 번호 자리처럼 배경 없이 아이콘만
 * loading: 이 곡을 불러오는 중이면 도는 표시를 보여 줘요 (누른 게 먹혔다는 걸 바로 알 수 있게)
 */
export function PlayOverlay({
  active,
  playing,
  loading = false,
  size = "sm",
  bare = false,
}: {
  active: boolean
  playing: boolean
  loading?: boolean
  size?: "sm" | "lg"
  bare?: boolean
}) {
  const icon =
    active && loading ? (
      <LoaderCircle className={cn("animate-spin", size === "lg" ? "size-5" : "size-3.5")} />
    ) : active && playing ? (
      <Pause className={cn("fill-current", size === "lg" ? "size-5" : "size-3.5")} />
    ) : (
      <Play className={cn("translate-x-px fill-current", size === "lg" ? "size-5" : "size-3.5")} />
    )

  return (
    <span
      className={cn(
        "absolute inset-0 flex items-center justify-center transition-opacity",
        !bare && "bg-black/45",
        active ? "opacity-100" : "opacity-0 group-hover/track:opacity-100"
      )}
    >
      {bare ? (
        <span className="text-foreground">{icon}</span>
      ) : (
        <span
          className={cn(
            "flex items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg",
            size === "lg" ? "size-12" : "size-7"
          )}
        >
          {icon}
        </span>
      )}
    </span>
  )
}
