import { storedSetting } from "./stored-setting"

const MAX_RECENT = 8

const setting = storedSetting<string[]>(
  "sonnely:recent-searches",
  [],
  (raw) => {
    try {
      const value: unknown = JSON.parse(raw)
      if (!Array.isArray(value)) return undefined
      return value.filter((v): v is string => typeof v === "string").slice(0, MAX_RECENT)
    } catch {
      return undefined
    }
  },
  (value) => JSON.stringify(value)
)

/** 이 기기에서 최근에 찾은 검색어 (새것부터) */
export const useRecentSearches = setting.useValue

export function addRecentSearch(term: string) {
  const clean = term.trim()
  if (!clean) return
  const rest = setting.read().filter((t) => t.toLowerCase() !== clean.toLowerCase())
  setting.set([clean, ...rest].slice(0, MAX_RECENT))
}

export function clearRecentSearches() {
  setting.set([])
}
