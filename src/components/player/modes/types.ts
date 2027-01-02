import type { Track } from "@/lib/types"
import type { LyricsState } from "../use-lyrics"

/** 새 모드 화면이 받는 값. 모드마다 필요한 것만 꺼내 써요 */
export type ModeProps = {
  track: Track
  lyrics: LyricsState
  playing: boolean
  onNavigate: () => void
  /** The mouse has not moved for a few seconds */
  idle: boolean
}
