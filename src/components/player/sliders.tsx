"use client"

import { Slider } from "@/components/ui/slider"
import { formatDuration } from "@/lib/format"
import { useT } from "@/lib/i18n/locale"

import { usePlaybackPosition, usePlayer } from "./player-context"

function first(value: number | readonly number[]): number {
  return typeof value === "number" ? value : (value[0] ?? 0)
}

export function SeekSlider({ className }: { className?: string }) {
  const { duration, seek } = usePlayer()
  const position = usePlaybackPosition()
  const t = useT().player
  return (
    <Slider
      aria-label={t.position}
      value={[position]}
      max={duration || 1}
      step={1}
      onValueChange={(v) => seek(first(v))}
      className={className}
    />
  )
}

/** 지난 시간. 1초마다 이 글자만 다시 그려요 */
export function ElapsedTime() {
  return formatDuration(usePlaybackPosition())
}

/** 남은 시간 */
export function RemainingTime() {
  const { duration } = usePlayer()
  return <>-{formatDuration(Math.max(0, duration - usePlaybackPosition()))}</>
}

export function VolumeSlider({ className }: { className?: string }) {
  const { volume, setVolume } = usePlayer()
  const t = useT().player
  return (
    <Slider
      aria-label={t.volume}
      value={[volume * 100]}
      max={100}
      step={1}
      onValueChange={(v) => setVolume(first(v) / 100)}
      className={className}
    />
  )
}
