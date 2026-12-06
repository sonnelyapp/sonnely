"use client"

import Link from "next/link"
import { Pause, Play } from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { usePlayer } from "@/components/player/player-provider"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"

/** 급상승 차트용 카드. 재생 버튼은 마우스를 올리거나 재생 중일 때 커버 오른쪽 아래에 떠요 */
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
  const playing = active && isPlaying

  return (
    <div className="group/track flex w-40 shrink-0 snap-start flex-col gap-2.5 rounded-xl border bg-card p-2.5 transition-colors hover:bg-accent lg:w-auto">
      <div className="relative">
        <CoverArt hue={track.coverHue} src={track.coverUrl} className="w-full rounded-lg">
          <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white backdrop-blur">
            {rank}위
          </span>
        </CoverArt>
        <button
          type="button"
          onClick={() => play(track, queue)}
          aria-label={`${track.artist.name} - ${track.title} ${playing ? "일시정지" : "재생"}`}
          className={cn(
            "absolute right-2 bottom-2 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-black/30 transition-all hover:scale-105 active:scale-95",
            active
              ? "translate-y-0 opacity-100"
              : "sm:translate-y-1 sm:opacity-0 sm:group-hover/track:translate-y-0 sm:group-hover/track:opacity-100 sm:focus-visible:opacity-100"
          )}
        >
          {playing ? (
            <Pause className="size-5 fill-current" />
          ) : (
            <Play className="ml-0.5 size-5 fill-current" />
          )}
        </button>
      </div>
      <span className="min-w-0 px-0.5">
        <Link
          href={`/track/${track.id}`}
          className={cn("block truncate text-sm font-bold hover:underline", active && "text-primary")}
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
