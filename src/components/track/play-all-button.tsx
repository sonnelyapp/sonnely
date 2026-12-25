"use client"

import { LoaderCircle, Pause, Play } from "lucide-react"

import { usePlayer } from "@/components/player/player-provider"
import { useT } from "@/lib/i18n/locale"
import { isPlayable, type Track } from "@/lib/types"
import { cn } from "@/lib/utils"

/** 목록 전체를 처음부터 재생. 이 목록을 재생 중이면 일시정지/다시 재생 버튼이 돼요 */
export function PlayAllButton({
  tracks,
  className,
}: {
  tracks: Track[]
  className?: string
}) {
  const { current, isPlaying, loading, play, prepare, toggle } = usePlayer()
  const t = useT()
  const playingThis = current !== null && tracks.some((track) => track.id === current.id)
  const first = tracks.find(isPlayable)
  const prepareFirst = () => {
    if (!playingThis && first) prepare(first)
  }

  return (
    <button
      type="button"
      onClick={() => (playingThis ? toggle() : first && play(first, tracks))}
      onPointerEnter={prepareFirst}
      onFocus={prepareFirst}
      onPointerDown={(event) => {
        if (event.button === 0) prepareFirst()
      }}
      disabled={!first}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground transition-transform hover:scale-[1.03] active:scale-95 disabled:opacity-50",
        className
      )}
    >
      {playingThis && loading ? (
        <>
          <LoaderCircle className="size-4 animate-spin" />
          {t.player.loading}
        </>
      ) : playingThis && isPlaying ? (
        <>
          <Pause className="size-4 fill-current" />
          {t.player.pause}
        </>
      ) : (
        <>
          <Play className="size-4 fill-current" />
          {playingThis ? t.track.resume : t.track.playAll}
        </>
      )}
    </button>
  )
}
