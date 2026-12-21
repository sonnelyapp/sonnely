import type { Locale } from "@/lib/i18n/locale-script"
import type { Track } from "@/lib/types"
import { artworkUrl } from "./convert"

export type Playback = {
  current: Track | null
  isPlaying: boolean
  position: number
  duration: number
  live: boolean
}

export type PresenceSync = { id: string; startedAt: number } | null

export function presenceSync({ current, isPlaying, position }: Playback, now: number): PresenceSync {
  if (!current || !isPlaying) return null
  const elapsed = Number.isFinite(position) ? Math.max(0, position) : 0
  return { id: current.id, startedAt: now - Math.round(elapsed * 1000) }
}

export function shouldSendPresence(previous: PresenceSync | undefined, next: PresenceSync, live: boolean) {
  if (!previous || !next) return previous !== next
  // Normal playback advances the position and the clock together, leaving the start time unchanged.
  return previous.id !== next.id || (!live && Math.abs(previous.startedAt - next.startedAt) > 2000)
}

export function discordActivity(playback: Playback, now: number, locale: Locale) {
  const { current, duration, live } = playback
  const sync = presenceSync(playback, now)
  if (!current || !sync) return null
  const { startedAt } = sync
  return {
    title: current.title,
    artist: current.artistName,
    album: current.albumName,
    artworkUrl: artworkUrl(current.artwork, 512) ?? current.coverUrl,
    songUrl: current.appleMusicUrl,
    startedAt,
    ...(!live && Number.isFinite(duration) && duration > 0 ? { endsAt: startedAt + Math.round(duration * 1000) } : {}),
    locale,
  }
}
