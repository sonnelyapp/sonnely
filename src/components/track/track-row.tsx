"use client"

import Link from "next/link"
import { Repeat2 } from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { usePlayer } from "@/components/player/player-provider"
import { Badge } from "@/components/ui/badge"
import { formatCount, formatDuration } from "@/lib/format"
import { genreLabel } from "@/lib/genres"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { PlayOverlay } from "./play-overlay"

/** 차트 목록의 한 줄. 커버를 누르면 이 목록 순서대로 재생하고, 제목을 누르면 곡 페이지로 가요 */
export function TrackRow({
  track,
  queue,
  rank,
  meta,
  action,
}: {
  track: Track
  queue: Track[]
  rank?: number
  /** 오른쪽에 보여줄 보조 정보 (예: "3시간 전"). 없으면 곡 길이 */
  meta?: string
  /** 줄 오른쪽 끝에 붙이는 버튼 (예: 플레이리스트에서 빼기) */
  action?: React.ReactNode
}) {
  const { current, isPlaying, play } = usePlayer()
  const active = current?.id === track.id

  return (
    <li
      className={cn(
        "group/track flex w-full items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/60",
        active && "bg-muted/60"
      )}
    >
      {rank !== undefined && (
        <span
          className={cn(
            "w-6 shrink-0 text-center text-base font-bold tabular-nums",
            rank <= 3 ? "text-primary" : "text-muted-foreground"
          )}
        >
          {rank}
        </span>
      )}

      <button
        type="button"
        onClick={() => play(track, queue)}
        aria-label={`${track.artist.name} - ${track.title} ${active && isPlaying ? "일시정지" : "재생"}`}
        className="shrink-0 rounded-md"
      >
        <CoverArt hue={track.coverHue} src={track.coverUrl} className="size-11">
          <PlayOverlay active={active} playing={isPlaying} />
        </CoverArt>
      </button>

      <span className="min-w-0 flex-1">
        <Link
          href={`/track/${track.id}`}
          className={cn(
            "block truncate text-sm font-semibold hover:underline",
            active && "text-primary"
          )}
        >
          {track.title}
        </Link>
        <Link
          href={`/artist/${track.artist.handle}`}
          className="block truncate text-xs text-muted-foreground hover:text-foreground hover:underline"
        >
          {track.artist.name}
        </Link>
      </span>

      <Badge variant="secondary" className="hidden sm:inline-flex">
        {genreLabel(track.genre)}
      </Badge>

      <span className="hidden w-16 items-center justify-end gap-1 text-xs text-muted-foreground tabular-nums sm:flex">
        <Repeat2 className="size-3.5" aria-label="루프 수" />
        {formatCount(track.stats.loops)}
      </span>

      <span className="w-16 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
        {meta ?? formatDuration(track.durationSec)}
      </span>

      {action}
    </li>
  )
}
