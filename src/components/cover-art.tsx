import { AudioLines } from "lucide-react"
import { cn } from "@/lib/utils"

/** 커버 이미지가 없을 때 곡마다 다른 그라데이션으로 보여줘요 */
export function CoverArt({
  hue,
  className,
  children,
}: {
  hue: number
  className?: string
  children?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "relative flex aspect-square shrink-0 items-center justify-center overflow-hidden rounded-md",
        className
      )}
      style={{
        background: `linear-gradient(135deg, oklch(0.72 0.14 ${hue}), oklch(0.32 0.1 ${hue + 50}))`,
      }}
    >
      <AudioLines className="size-2/5 text-white/35" aria-hidden />
      {children}
    </div>
  )
}
