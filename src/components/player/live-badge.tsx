import { cn } from "@/lib/utils"

/** 생방송 표시. 진행 바 자리에 놓여요 */
export function LiveBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-foreground/10 px-2.5 py-0.5 text-[11px] font-bold tracking-wide",
        className
      )}
    >
      <span className="size-1.5 animate-pulse rounded-full bg-red-500" aria-hidden />
      LIVE
    </span>
  )
}
