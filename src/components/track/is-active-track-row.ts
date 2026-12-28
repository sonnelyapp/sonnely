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

  // In the same list only the row at the playing position is active, even when the song is there twice
  const sameList =
    playing.length === queue.length && playing[queueIndex]?.id === track.id && queue[queueIndex]?.id === track.id
  return shuffle || !sameList
}
