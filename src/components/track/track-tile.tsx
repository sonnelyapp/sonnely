"use client"

import Link from "next/link"

import { CoverArt } from "@/components/cover-art"
import { usePlayer } from "@/components/player/player-provider"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { PlayOverlay } from "./play-overlay"

/** 홈 위쪽의 바로가기 타일. 커버를 누르면 재생, 제목을 누르면 곡 페이지로 가요 */
export function TrackTile({ track, queue }: { track: Track; queue: Track[] }) {
  const { current, isPlaying, play } = usePlayer()
  const active = current?.id === track.id

  return (
    <li
      className={cn(
        "group/track flex min-w-0 items-center gap-3 overflow-hidden rounded-lg bg-muted pr-3 transition-colors hover:bg-accent",
        active && "bg-accent"
      )}
    >
      <button
        type="button"
        onClick={() => play(track, queue)}
        aria-label={`${track.artist.name} - ${track.title} ${active && isPlaying ? "일시정지" : "재생"}`}
        className="shrink-0"
      >
        <CoverArt hue={track.coverHue} src={track.coverUrl} className="size-14 rounded-none">
          <PlayOverlay active={active} playing={isPlaying} />
        </CoverArt>
      </button>
      <span className="min-w-0">
        <Link
          href={`/track/${track.id}`}
          className={cn("block truncate text-sm font-bold hover:underline", active && "text-primary")}
        >
          {track.title}
        </Link>
        <span className="block truncate text-xs text-muted-foreground">{track.artist.name}</span>
      </span>
    </li>
  )
}
