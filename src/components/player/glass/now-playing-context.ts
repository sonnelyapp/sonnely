import { createContext, useContext } from "react"

import type { NowPlayingMode } from "../now-playing-mode"
import type { LyricsState } from "../use-lyrics"

type Value = { mode: NowPlayingMode; lyrics: LyricsState["lyrics"] }

/** What the buttons need to know about the screen they are on */
export const NowPlayingContext = createContext<Value | null>(null)

export function useNowPlaying(): Value {
  const value = useContext(NowPlayingContext)
  if (!value) throw new Error("useNowPlaying must be used on the now playing screen")
  return value
}
