"use client"

import { createContext, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react"

import {
  discordActivity,
  type Playback,
  type PresenceSync,
  presenceSync,
  shouldSendPresence,
} from "@/lib/apple/discord-presence"
import { useLocale } from "@/lib/i18n/locale"

type Status = { enabled: boolean; connected: boolean }
type Setting = Status & { saving?: boolean }

export const DiscordPresenceContext = createContext<{
  status: Setting | null
  setStatus: Dispatch<SetStateAction<Setting | null>>
} | null>(null)

export async function readDiscordPresence() {
  return window.__TAURI_INTERNALS__?.invoke<Status>("get_discord_presence")
}

export function useDiscordPresence({ current, isPlaying, position, duration, live }: Playback) {
  const locale = useLocale()
  const [status, setStatus] = useState<Setting | null>(null)
  const probed = useRef(false)
  const synced = useRef<PresenceSync | undefined>(undefined)

  useEffect(() => {
    if (probed.current || !document.documentElement.dataset.desktop) return
    probed.current = true
    // Older desktop versions have no Discord commands. Leave the setting hidden for this session.
    void readDiscordPresence()
      .then((result) => {
        if (result) setStatus(result)
      })
      .catch(() => {})
  }, [])

  const enabled = status?.enabled && !status.saving
  useEffect(() => {
    if (!enabled) {
      synced.current = undefined
      return
    }
    const playback = { current, isPlaying, position, duration, live }
    const now = Date.now()
    const next = presenceSync(playback, now)
    if (!shouldSendPresence(synced.current, next, live)) return
    synced.current = next
    const activity = discordActivity(playback, now, locale)
    void window.__TAURI_INTERNALS__?.invoke("update_discord_presence", { activity }).catch(() => {})
  }, [enabled, current, isPlaying, position, duration, live, locale])

  return useMemo(() => ({ status, setStatus }), [status])
}
