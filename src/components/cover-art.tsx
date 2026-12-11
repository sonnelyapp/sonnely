import { AudioLines } from "lucide-react"
import { cn } from "@/lib/utils"

/** 커버 이미지가 있으면 보여주고, 없으면 곡마다 다른 그라데이션으로 보여줘요 */
export function CoverArt({
  hue,
  src,
  className,
  plain = false,
  children,
}: {
  hue: number
  src?: string
  className?: string
  /** 커버가 없을 때 가운데 음표 아이콘을 빼요 (화면을 꽉 채우는 배경 등) */
  plain?: boolean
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
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- Apple 이미지 서버에서 크기를 골라 바로 받아요
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className="absolute inset-0 size-full object-cover"
        />
      ) : plain ? null : (
        <AudioLines className="size-2/5 text-white/35" aria-hidden />
      )}
      {children}
    </div>
  )
}
