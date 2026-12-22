import type { Locale } from "@/lib/i18n/locale-script"
import type { Track } from "@/lib/types"
import { artworkUrl } from "./convert"

export type Playback = {
  current: Track | null
  isPlaying: boolean
  loading: boolean
  position: number
  duration: number
  live: boolean
}

type PresenceSync = { id: string; startedAt: number; endsAt?: number } | null

export function presenceSync({ current, isPlaying, position, duration, live }: Playback, now: number): PresenceSync {
  if (!current || !isPlaying) return null
  const elapsed = Number.isFinite(position) ? Math.max(0, position) : 0
  const startedAt = now - Math.round(elapsed * 1000)
  const sync = { id: current.id, startedAt }
  if (live || !Number.isFinite(duration) || duration <= 0) return sync
  return { ...sync, endsAt: startedAt + Math.round(duration * 1000) }
}

export function shouldSendPresence(previous: PresenceSync | undefined, next: PresenceSync, live: boolean) {
  if (!previous || !next) return previous !== next
  if (previous.id !== next.id) return true
  if ((previous.endsAt === undefined) !== (next.endsAt === undefined)) return true
  // Normal playback advances the position and the clock together, leaving the start time unchanged.
  if (live) return false
  if (Math.abs(previous.startedAt - next.startedAt) > 2000) return true
  return Math.abs((previous.endsAt ?? 0) - (next.endsAt ?? 0)) > 2000
}

export function discordActivity(playback: Playback, now: number, locale: Locale) {
  const { current } = playback
  const sync = presenceSync(playback, now)
  if (!current || !sync) return null
  const { startedAt, endsAt } = sync
  return {
    title: current.title,
    artist: current.artistName,
    album: current.albumName,
    artworkUrl: artworkUrl(current.artwork, 512) ?? current.coverUrl,
    songUrl: current.appleMusicUrl,
    startedAt,
    ...(endsAt === undefined ? {} : { endsAt }),
    locale,
  }
}

export function createPresenceSender(send: (activity: ReturnType<typeof discordActivity>) => void) {
  let sent: PresenceSync | undefined
  let sentLocale: Locale | undefined
  let pending: { sync: PresenceSync; playback: Playback; now: number; locale: Locale } | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  function cancel() {
    clearTimeout(timer)
    pending = undefined
  }

  function flush() {
    if (!pending) return
    const { sync, playback, now, locale } = pending
    pending = undefined
    sent = sync
    sentLocale = locale
    send(discordActivity(playback, now, locale))
  }

  function update(playback: Playback, locale: Locale) {
    if (playback.current && playback.loading) return cancel()
    const now = Date.now()
    const sync = presenceSync(playback, now)
    // The button label follows the language, so a language change needs a new activity even for the same song.
    const localeChanged = sync !== null && sentLocale !== undefined && sentLocale !== locale
    if (!shouldSendPresence(sent, sync, playback.live) && !localeChanged) return cancel()

    // Keep the latest sample without letting ordinary progress ticks postpone the send.
    if (shouldSendPresence(pending?.sync, sync, playback.live) || (pending !== undefined && pending.locale !== locale)) {
      clearTimeout(timer)
      timer = setTimeout(flush, sync ? 300 : 1000)
    }
    pending = { sync, playback, now, locale }
  }

  return { update, cancel }
}
