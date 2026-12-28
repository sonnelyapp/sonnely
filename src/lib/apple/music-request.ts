import { isAppleAuthError, isTransientAppleError } from "./apple-errors"
import { fetchMeJson } from "./me-client"
import type { MusicKitInstance } from "./musickit-client"
import type { AmList } from "./types"

type Query = Record<string, string | number>

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

/** Tries up to three times while Apple has a passing problem */
export async function withAppleRetry<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run()
    } catch (error) {
      if (isAppleAuthError(error) || !isTransientAppleError(error) || attempt === 2) throw error
      await wait(400 * 2 ** attempt)
    }
  }
}

/** Reads one Apple Music API address. Library (/v1/me) reads fall back to our proxy when Apple fails */
export async function appleGet<T>(music: MusicKitInstance, path: string, query?: Query): Promise<T> {
  if (/^\/?v1\/me\//.test(path)) return withAppleRetry(() => fetchMeJson<T>(music, path, query))
  return withAppleRetry(async () => (await music.api.music<T>(path, query)).data)
}

type PageOptions<TItem, TOut> = {
  path: string
  query?: Query
  /** A small first page puts something on screen sooner */
  firstPageSize?: number
  pageSize?: number
  maxItems: number
  map: (items: TItem[]) => TOut
  merge: (prev: TOut, page: TOut) => TOut
}

/** Reads a list page by page and pushes everything read so far after each one */
export async function loadPages<TItem, TOut>(
  music: MusicKitInstance,
  push: (data: TOut) => void,
  { path, query, firstPageSize, pageSize = 100, maxItems, map, merge }: PageOptions<TItem, TOut>
): Promise<void> {
  let loaded: TOut | undefined
  let limit = firstPageSize ?? pageSize
  for (let offset = 0; offset < maxItems; ) {
    const { data, next } = await appleGet<AmList<TItem>>(music, path, { ...query, limit, offset })
    loaded = loaded === undefined ? map(data) : merge(loaded, map(data))
    push(loaded)
    offset += data.length
    if (!next || data.length === 0) break
    limit = pageSize
  }
}

/** The same, for callers that only need the complete list */
export async function fetchAllPages<T>(music: MusicKitInstance, path: string, maxItems: number): Promise<T[]> {
  let items: T[] = []
  await loadPages<T, T[]>(music, (all) => (items = all), {
    path,
    maxItems,
    map: (page) => page,
    merge: (all, page) => [...all, ...page],
  })
  return items
}

/**
 * Finds out whether the library still answers this login.
 * "auth" means signing in again is needed. "server" can be a passing problem at Apple.
 */
export async function probeLibraryAccess(music: MusicKitInstance): Promise<"ok" | "auth" | "server"> {
  try {
    await appleGet(music, "/v1/me/library/songs", { limit: 1 })
    return "ok"
  } catch (error) {
    return isAppleAuthError(error) ? "auth" : "server"
  }
}
