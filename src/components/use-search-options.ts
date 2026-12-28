import { useEffect, useState } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { fetchSuggestions, type Suggestions, type TopResult } from "@/lib/apple/search-suggestions"
import { useRecentSearches } from "@/lib/recent-searches"

const SUGGEST_DELAY_MS = 180

export type SearchOption =
  | { id: string; kind: "recent" | "term"; text: string }
  | { id: string; kind: "top"; item: TopResult }

export function useSearchOptions(typed: string, open: boolean): SearchOption[] {
  const { music } = useAppleMusic()
  const recents = useRecentSearches()
  const [suggestions, setSuggestions] = useState<Suggestions | null>(null)

  useEffect(() => {
    if (!open || !typed || !music) return
    let alive = true
    const timer = setTimeout(() => {
      fetchSuggestions(music, typed).then(
        (data) => {
          if (alive) setSuggestions(data)
        },
        () => {
          if (alive) setSuggestions(null)
        }
      )
    }, SUGGEST_DELAY_MS)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [open, typed, music])

  // Keep the previous suggestions visible while the next request is pending.
  if (!typed) return recents.map((text) => ({ id: `recent-${text}`, kind: "recent", text }))
  return [
    ...(suggestions?.terms ?? []).map((text) => ({ id: `term-${text}`, kind: "term" as const, text })),
    ...(suggestions?.top ?? []).map((item) => ({ id: item.key, kind: "top" as const, item })),
  ]
}
