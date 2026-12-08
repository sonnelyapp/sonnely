"use client"

import { Slider } from "@/components/ui/slider"
import { usePlayer } from "./player-provider"

function first(value: number | readonly number[]): number {
  return typeof value === "number" ? value : (value[0] ?? 0)
}

export function SeekSlider({ className }: { className?: string }) {
  const { position, duration, seek } = usePlayer()
  return (
    <Slider
      aria-label="재생 위치"
      value={[position]}
      max={duration || 1}
      step={1}
      onValueChange={(v) => seek(first(v))}
      className={className}
    />
  )
}

export function VolumeSlider({ className }: { className?: string }) {
  const { volume, setVolume } = usePlayer()
  return (
    <Slider
      aria-label="볼륨"
      value={[volume * 100]}
      max={100}
      step={1}
      onValueChange={(v) => setVolume(first(v) / 100)}
      className={className}
    />
  )
}
