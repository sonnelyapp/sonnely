"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { type ApiState, type LoadResult, visibleState } from "@/lib/apple/api-state"
import { isAppleAuthError } from "@/lib/apple/apple-errors"
import { getMeCacheAccount, isMeCacheFresh, readMeCache, shareMeProgressiveLoad } from "@/lib/apple/me-cache"
import { appleGet } from "@/lib/apple/music-request"
import type { MusicKitInstance } from "@/lib/apple/musickit-client"
import { useAppleMusic } from "./apple-music-provider"

export type { ApiState }

/**
 * Loads something that needs the user's Apple ID, such as their library, and pushes it page by page.
 * A cached list is shown at once and only loaded again when it is old, and components that ask for the same
 * key share one load.
 */
export function useAppleProgressiveLoader<T>(
  key: string | null,
  load: (music: MusicKitInstance, push: (data: T) => void) => Promise<void>
): ApiState<T> {
  const { status, music, authorized, libraryVersion: version, reportAuthError } = useAppleMusic()
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<LoadResult<T> | null>(null)
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    if (!music || !authorized || !key) return
    if (attempt === 0 && isMeCacheFresh(key, version)) return
    let alive = true
    const account = getMeCacheAccount()
    const finish = (state: ApiState<T>) => {
      if (alive) setResult({ key, attempt, version, account, state })
    }
    // A complete list from last time stays up until the new one is complete too.
    // Otherwise 500 songs would shrink to 25 and grow back
    const hadList = readMeCache<T>(key, version) !== undefined
    let latest: { data: T } | null = null

    shareMeProgressiveLoad<T>(
      key,
      version,
      (push) => loadRef.current(music, push),
      (data) => {
        latest = { data }
        if (!hadList) finish({ status: "done", data })
      }
    )
      .then(() => {
        if (hadList && latest) finish({ status: "done", data: latest.data })
      })
      .catch((error: unknown) => {
        // Not console.error: Next's development overlay would cover the screen
        console.warn(error)
        const expired = isAppleAuthError(error)
        if (alive && expired) reportAuthError()
        if (hadList || latest) return
        finish(expired ? { status: "auth-expired" } : { status: "error", retry })
      })
    return () => {
      alive = false
    }
  }, [music, authorized, key, version, attempt, retry, reportAuthError])

  if (status === "loading") return { status: "loading" }
  if (status !== "ready" || !authorized) return { status: "signed-out" }
  if (!key) return { status: "loading" }
  return visibleState(readMeCache<T>(key, version), result, { key, attempt, version, account: getMeCacheAccount() })
}

/** The same, for something that arrives in one piece */
export function useAppleLoader<T>(
  key: string | null,
  load: (music: MusicKitInstance) => Promise<T>
): ApiState<T> {
  return useAppleProgressiveLoader<T>(key, async (music, push) => push(await load(music)))
}

export function useAppleApi<T>(path: string, query: Record<string, string | number> = {}): ApiState<T> {
  const params = Object.entries(query).map(([name, value]) => [name, String(value)])
  return useAppleLoader(`${path}?${new URLSearchParams(params)}`, (music) => appleGet<T>(music, path, query))
}
