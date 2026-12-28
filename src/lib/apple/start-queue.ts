import type { PlayableTrack } from "@/lib/types"
import { type MusicKitInstance, toQueueItem } from "./musickit-client"
import { takePrepared } from "./prepare"

/**
 * One setQueue call drops a song that is in the list twice ([A, B, A] becomes [B, A], checked 2026-12-09).
 * playLater accepts repeats, so split the list into runs without any.
 */
export function splitRepeats<T extends Pick<PlayableTrack, "playParams">>(queue: T[]): T[][] {
  const runs: T[][] = [[]]
  let seen = new Set<string>()
  for (const track of queue) {
    if (seen.has(track.playParams.id)) {
      runs.push([])
      seen = new Set()
    }
    runs[runs.length - 1].push(track)
    seen.add(track.playParams.id)
  }
  return runs
}

/** Replaces the whole MusicKit queue and starts at index */
export async function startQueue(mk: MusicKitInstance, queue: PlayableTrack[], index: number): Promise<void> {
  const [first, ...rest] = splitRepeats(queue)
  if (rest.length === 0) {
    // An id is safer than an index for startWith, and a song prepared on hover starts right away
    const items = queue.map((track, i) => (i === index && takePrepared(track)) || toQueueItem(track))
    await mk.setQueue({ items, startWith: queue[index].playParams.id, startPlaying: true })
    return
  }
  const startsInFirst = index < first.length
  await mk.setQueue({
    items: first.map(toQueueItem),
    startWith: startsInFirst ? first[index].playParams.id : 0,
    startPlaying: startsInFirst,
  })
  for (const run of rest) await mk.playLater({ items: run.map(toQueueItem) })
  if (!startsInFirst) {
    await mk.changeToMediaAtIndex(index)
    await mk.play()
  }
}
