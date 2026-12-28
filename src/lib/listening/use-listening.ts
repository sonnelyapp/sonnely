"use client"

import { useEffect, useMemo, useState } from "react"

import { subscribe } from "./changes"
import { readDays, readRecording, readSongs, type Recording } from "./storage"
import { localDate, monthlyTotals, summarizeListening } from "./summary"
import type { ListeningDay, ListeningRange, ListeningSong } from "./types"

export function useRecording() {
  const [recording, setRecording] = useState<Recording | null>()
  useEffect(() => {
    let active = true
    function update(next: Recording) {
      if (active) setRecording(prev => prev && prev.generation > next.generation ? prev : next)
    }
    function refresh() {
      readRecording().then(update).catch(() => {
        if (active) setRecording(null)
      })
    }
    const unsubscribe = subscribe(change => {
      if (typeof change === "object") update(change)
    })
    refresh()
    window.addEventListener("focus", refresh)
    return () => {
      active = false
      window.removeEventListener("focus", refresh)
      unsubscribe()
    }
  }, [])
  return recording
}

function useDays(year?: number) {
  const [result, setResult] = useState<{ year?: number; days: ListeningDay[] | null }>()
  useEffect(() => {
    let revision = 0
    function refresh() {
      const request = ++revision
      readDays(year).catch(() => null).then(days => {
        if (request === revision) setResult({ year, days })
      })
    }
    const unsubscribe = subscribe(change => {
      if (change === "failed") {
        revision++
        setResult({ year, days: null })
      } else refresh()
    })
    refresh()
    window.addEventListener("focus", refresh)
    return () => {
      revision++
      window.removeEventListener("focus", refresh)
      unsubscribe()
    }
  }, [year])
  return result?.year === year ? result?.days : undefined
}

/** Milliseconds listened in each month (12 entries) of a year, or null when nothing was recorded that year */
export function useYearListening(year: number): number[] | null {
  const days = useDays(year)
  return useMemo(() => days?.length ? monthlyTotals(days, year) : null, [days, year])
}

function useToday() {
  const [today, setToday] = useState("")
  useEffect(() => {
    let timer: number
    function update() {
      const now = new Date()
      setToday(localDate(now))
      window.clearTimeout(timer)
      timer = window.setTimeout(update, now.setHours(24, 0, 0, 0) - Date.now() + 1)
    }
    update()
    window.addEventListener("focus", update)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("focus", update)
    }
  }, [])
  return today
}

export function useListening(range: ListeningRange) {
  const today = useToday()
  const days = useDays()
  const [snapshot, setSnapshot] = useState<{
    summary: ReturnType<typeof summarizeListening>
    songs: Map<string, ListeningSong>
    range: ListeningRange
  } | null>()
  useEffect(() => {
    if (!days || !today) return
    let active = true
    const summary = summarizeListening(days, range, new Date(today + "T12:00:00"))
    readSongs(summary.top.map(row => row.id)).then(rows => {
      if (!active) return
      const songs = new Map<string, ListeningSong>()
      for (const song of rows) if (song) songs.set(song.id, song)
      setSnapshot({ summary, songs, range })
    }).catch(() => {
      if (active) setSnapshot(null)
    })
    return () => { active = false }
  }, [days, today, range])
  return {
    today,
    summary: snapshot?.summary,
    songs: snapshot?.songs,
    range: snapshot?.range ?? range,
    unavailable: days === null || snapshot === null,
  }
}
