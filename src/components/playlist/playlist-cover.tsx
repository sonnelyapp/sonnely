import { ListMusic } from "lucide-react"

import type { PlaylistCoverItem } from "@/lib/playlists"
import { cn } from "@/lib/utils"

/** 플레이리스트 커버: 곡이 4개 이상이면 2×2 모자이크, 적으면 첫 곡 커버, 없으면 기본 그림 */
export function PlaylistCover({
  covers,
  className,
}: {
  covers: PlaylistCoverItem[]
  className?: string
}) {
  const tiles = covers.length >= 4 ? covers.slice(0, 4) : covers.slice(0, 1)

  return (
    <div
      className={cn(
        "relative grid aspect-square shrink-0 overflow-hidden rounded-lg bg-muted",
        tiles.length === 4 && "grid-cols-2",
        className
      )}
    >
      {tiles.length === 0 ? (
        <div className="flex items-center justify-center bg-gradient-to-br from-primary/40 to-primary/5">
          <ListMusic className="size-2/5 text-primary" aria-hidden />
        </div>
      ) : (
        tiles.map((c, i) =>
          c.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- 커버는 R2에서 바로 받아요
            <img key={i} src={c.url} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <div
              key={i}
              className="size-full"
              style={{
                background: `linear-gradient(135deg, oklch(0.72 0.14 ${c.hue}), oklch(0.32 0.1 ${c.hue + 50}))`,
              }}
            />
          )
        )
      )}
    </div>
  )
}
