"use client"

import { useEffect, useMemo, useSyncExternalStore } from "react"

import { useLocale } from "@/lib/i18n/locale"
import type { Lyrics } from "@/lib/lyrics/format"
import { detectReadingLang, lyricReadings, type ReadingScript } from "@/lib/lyrics/reading"
import { storedSetting } from "@/lib/stored-setting"
import { usePlayer } from "./player-provider"

/** Pronunciation under lyric lines. Off by default so dictionaries load only when asked. */
const setting = storedSetting<boolean>("sonnely:lyric-readings", false, (raw) =>
  raw === "true" ? true : raw === "false" ? false : undefined
)
export const useLyricReadingsEnabled = setting.useValue
export const setLyricReadingsEnabled = setting.set

type Status = "idle" | "loading" | "ready" | "error"

type Entry = {
  status: Status
  readings: (string | null)[] | null
  controller: AbortController
  songId: string
  script: ReadingScript
}

const cache = new Map<string, Entry>()
const listeners = new Set<() => void>()
let version = 0

function notify() {
  version++
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function abortEntry(key: string, entry: Entry) {
  cache.delete(key)
  if (entry.status === "loading") entry.controller.abort()
}

/** Drop requests and results that no longer belong to the current song, script, or enabled state. */
function discardOthers(songId: string | null, script: ReadingScript, keep: boolean) {
  let changed = false
  for (const [key, entry] of cache) {
    if (keep && entry.songId === songId && entry.script === script) continue
    abortEntry(key, entry)
    changed = true
  }
  if (changed) notify()
}

function load(key: string, songId: string, lines: string[], script: ReadingScript) {
  const existing = cache.get(key)
  if (existing) return

  const controller = new AbortController()
  const entry: Entry = { status: "loading", readings: null, controller, songId, script }
  cache.set(key, entry)
  notify()
  lyricReadings(lines, script, controller.signal).then(
    (readings) => {
      if (cache.get(key) !== entry || controller.signal.aborted) return
      entry.status = "ready"
      entry.readings = readings
      notify()
    },
    () => {
      if (cache.get(key) !== entry || controller.signal.aborted) return
      entry.status = "error"
      notify()
    }
  )
}

export type LyricReadingsState = {
  /** The menu row shows only when the current lyrics can have a pronunciation. */
  available: boolean
  enabled: boolean
  status: Status
  readings: (string | null)[] | null
}

export function useLyricReadings(lyrics: Lyrics | null | undefined): LyricReadingsState {
  const enabled = useLyricReadingsEnabled()
  const locale = useLocale()
  const { current } = usePlayer()
  const songId = current?.id ?? null
  const script: ReadingScript = locale === "ko" ? "hangul" : "latin"
  useSyncExternalStore(subscribe, () => version, () => 0)

  const texts = useMemo(() => lyrics?.lines.map((line) => (line.spacer ? "" : line.text)) ?? null, [lyrics])
  const lang = useMemo(() => (texts ? detectReadingLang(texts) : null), [texts])
  const available = lang === "ja" || (lang === "en" && locale === "ko")
  const content = texts ? JSON.stringify(texts) : ""
  const key = `${songId ?? ""}\n${script}\n${content}`
  const wanted = enabled && available && !!texts && songId !== null

  useEffect(() => {
    discardOthers(songId, script, wanted)
    if (wanted && texts) load(key, songId, texts, script)
  }, [wanted, key, songId, script, texts])

  const entry = wanted ? cache.get(key) : undefined
  const readings = entry?.status === "ready" && entry.readings?.length === texts?.length ? entry.readings : null
  return {
    available,
    enabled,
    status: !wanted ? "idle" : (entry?.status ?? "loading"),
    readings: readings?.some((reading) => reading) ? readings : null,
  }
}
