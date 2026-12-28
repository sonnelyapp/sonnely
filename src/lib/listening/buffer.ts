import { localDate } from "./summary"
import type { ListeningDay, ListeningSong } from "./types"

export type Batch = {
  days: Map<string, ListeningDay>
  songs: Map<string, ListeningSong>
}

function empty(): Batch {
  return { days: new Map(), songs: new Map() }
}

export function addDay(day: ListeningDay, previous?: ListeningDay): ListeningDay {
  if (!previous) return day
  for (const [id, ms] of Object.entries(day.songs)) {
    previous.songs[id] = (previous.songs[id] ?? 0) + ms
  }
  previous.ms += day.ms
  return previous
}

export function createBuffer(
  save: (batch: Batch, generation: number) => Promise<void>,
  allowed: (date: string) => boolean = () => true
) {
  let pending = empty()
  let generation = -1
  let enabled = false

  function configure(next: { enabled: boolean; generation: number }) {
    if (next.generation <= generation) return false
    generation = next.generation
    enabled = next.enabled
    pending = empty()
    return true
  }

  function add(end: number, ms: number, song: ListeningSong | null) {
    if (!enabled || ms <= 0) return
    const start = end - ms
    while (end > start) {
      const date = new Date(end - 1)
      const key = localDate(date)
      if (!allowed(key)) break
      const from = Math.max(start, date.setHours(0, 0, 0, 0))
      const day = pending.days.get(key) ?? { date: key, ms: 0, songs: {} }
      day.ms += end - from
      if (song) {
        pending.songs.set(song.id, song)
        day.songs[song.id] = (day.songs[song.id] ?? 0) + (end - from)
      }
      pending.days.set(key, day)
      end = from
    }
  }

  async function flush() {
    if (!pending.days.size) return
    const batch = pending
    const version = generation
    pending = empty()
    try {
      await save(batch, version)
    } catch (error) {
      if (generation !== version) return
      for (const [key, day] of batch.days) pending.days.set(key, addDay(day, pending.days.get(key)))
      for (const [id, song] of batch.songs) if (!pending.songs.has(id)) pending.songs.set(id, song)
      throw error
    }
  }

  return { configure, add, flush }
}
