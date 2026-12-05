"use client"

import { Pause, Play } from "lucide-react"

import { usePlayer } from "@/components/player/player-provider"
import { formatDuration } from "@/lib/format"
import type { Track } from "@/lib/types"
import { Waveform } from "./waveform"

/** 곡 페이지의 재생 버튼과 파형. 파형을 누르면 그 위치로 이동해요 */
export function TrackPlayer({ track, queue }: { track: Track; queue: Track[] }) {
  const { current, isPlaying, position, play, seek } = usePlayer()
  const active = current?.id === track.id
  const progress = active ? position / track.durationSec : 0

  function onSeek(e: React.MouseEvent<HTMLDivElement>) {
    // 아직 재생 중인 곡이 아니면 처음부터 재생해요
    if (!active) return play(track, queue)
    const rect = e.currentTarget.getBoundingClientRect()
    seek(((e.clientX - rect.left) / rect.width) * track.durationSec)
  }

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={() => play(track, queue)}
        aria-label={active && isPlaying ? "일시정지" : "재생"}
        className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 active:scale-95"
      >
        {active && isPlaying ? (
          <Pause className="size-6 fill-current" />
        ) : (
          <Play className="ml-0.5 size-6 fill-current" />
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div
          role="slider"
          tabIndex={-1}
          aria-label="재생 위치"
          aria-valuemin={0}
          aria-valuemax={Math.round(track.durationSec)}
          aria-valuenow={Math.round(active ? position : 0)}
          onClick={onSeek}
          className="cursor-pointer"
        >
          {track.waveform && track.waveform.length > 0 ? (
            <Waveform peaks={track.waveform} progress={progress} className="h-16" />
          ) : (
            <div className="flex h-16 items-center">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/20">
                <div
                  className="h-full bg-primary"
                  style={{ width: `${Math.min(progress, 1) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>
        <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
          <span>{formatDuration(active ? position : 0)}</span>
          <span>{formatDuration(track.durationSec)}</span>
        </div>
      </div>
    </div>
  )
}
