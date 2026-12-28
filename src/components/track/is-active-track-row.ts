import type { PlayerContextValue } from "@/components/player/player-context"
import type { Track } from "@/lib/types"

type Playback = Pick<PlayerContextValue, "current" | "queue" | "queueIndex" | "shuffle">

export function isActiveTrackRow(
  track: Track,
  queue: Track[],
  position: number | undefined,
  { current, queue: playing, queueIndex, shuffle }: Playback
) {
  if (current?.id !== track.id) return false
  if (position === undefined || queueIndex === position) return true

  // Only disambiguate duplicates when the playing queue still lines up with these rows.
  if (shuffle || playing[queueIndex]?.id !== track.id || playing.length !== queue.length) return true
  return !queue.some((item, index) => index !== position && item.id === track.id)
}
