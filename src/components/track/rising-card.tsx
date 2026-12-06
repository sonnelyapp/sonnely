"use client"

import Link from "next/link"
import { TrendingUp } from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { usePlayer } from "@/components/player/player-provider"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { PlayOverlay } from "./play-overlay"

/** 급상승 차트용 큰 카드 */
export function RisingCard({
  track,
  queue,
  rank,
  label,
}: {
  track: Track
  queue: Track[]
  rank: number
  /** 예: "2일 전 업로드" */
  label: string
}) {
  const { current, isPlaying, play } = usePlayer()
  const active = current?.id === track.id

  return (
    <div className="group/track flex w-full flex-col gap-2 rounded-xl p-2 transition-colors hover:bg-muted/60">
      <button
        type="button"
        onClick={() => play(track, queue)}
        aria-label={`${track.artist.name} - ${track.title} ${active && isPlaying ? "일시정지" : "재생"}`}
        className="rounded-lg"
      >
        <CoverArt hue={track.coverHue} src={track.coverUrl} className="w-full rounded-lg">
          <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-bold text-primary backdrop-blur">
            <TrendingUp className="size-3" />
            {rank}위
          </span>
          <PlayOverlay active={active} playing={isPlaying} size="lg" />
        </CoverArt>
      </button>
      <span className="min-w-0 px-0.5">
        <Link
          href={`/track/${track.id}`}
          className={cn(
            "block truncate text-sm font-semibold hover:underline",
            active && "text-primary"
          )}
        >
          {track.title}
        </Link>
        <span className="block truncate text-xs text-muted-foreground">
          <Link
            href={`/artist/${track.artist.handle}`}
            className="hover:text-foreground hover:underline"
          >
            {track.artist.name}
          </Link>{" "}
          · {label}
        </span>
      </span>
    </div>
  )
}
