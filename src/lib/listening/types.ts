import type { Track } from "@/lib/types"

/** One local calendar day on this computer */
export type ListeningDay = {
  /** YYYY-MM-DD, local time */
  date: string
  /** All listening, live radio included */
  ms: number
  /** Milliseconds per song id. Live radio has no song */
  songs: Record<string, number>
}

/** What a list row needs to show a song later, without asking Apple again */
export type ListeningSong = Pick<Track, "id" | "title" | "artistName" | "coverUrl" | "coverHue">

export type ListeningRange = "week" | "month" | "year"
