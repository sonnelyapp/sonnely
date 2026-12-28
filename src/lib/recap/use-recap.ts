"use client"

import { useState } from "react"

import { useAppleLoader } from "@/components/apple/use-apple-api"
import { storedSetting } from "@/lib/stored-setting"

import { loadRecap, type Recap } from "./recap"
import { recapSeasonYear } from "./season"

const RECAP_KEY = "year-recap-v1"

/** The newest year-end recap. data is null when Apple has no recap for this account yet */
export function useRecap() {
  return useAppleLoader<Recap | null>(RECAP_KEY, loadRecap)
}

/** Year of the recap that was opened last on this computer, 0 when none was */
export const openedRecap = storedSetting<number>("sonnely:recap-opened", 0, (raw) => Number(raw) || undefined)

/**
 * The recap to offer in the account menu, or null outside the season and for accounts without one.
 * Once it was opened there is nothing left to look up, so later launches ask Apple for nothing.
 * Only for components that appear after sign-in: today's date is not known while the page is prerendered.
 */
export function useRecapOffer(): { year: number; unopened: Recap | null } | null {
  const [year] = useState(() => recapSeasonYear(new Date()))
  const opened = openedRecap.useValue() === year
  const state = useAppleLoader<Recap | null>(year && !opened ? RECAP_KEY : null, loadRecap)
  if (!year) return null
  if (opened) return { year, unopened: null }
  return state.status === "done" && state.data?.year === year ? { year, unopened: state.data } : null
}
