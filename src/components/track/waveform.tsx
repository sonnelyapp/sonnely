import { cn } from "@/lib/utils"

/** 파형 막대. progress(0~1)만큼은 포인트 색으로 칠해요 */
export function Waveform({
  peaks,
  progress = 0,
  className,
}: {
  peaks: number[]
  progress?: number
  className?: string
}) {
  const played = Math.floor(peaks.length * Math.min(Math.max(progress, 0), 1))
  return (
    <div className={cn("flex h-16 items-center gap-[2px]", className)} aria-hidden>
      {peaks.map((p, i) => (
        <span
          key={i}
          className={cn(
            "min-h-[3px] flex-1 rounded-full transition-colors",
            i < played ? "bg-primary" : "bg-foreground/25"
          )}
          style={{ height: `${Math.max(p, 0.04) * 100}%` }}
        />
      ))}
    </div>
  )
}
