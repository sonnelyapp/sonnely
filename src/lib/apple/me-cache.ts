/**
 * 보관함 목록 메모리 캐시.
 * 탭을 나갔다 와도 바로 보여주고, 뒤에서 최신으로 바꿔요 (SWR).
 * libraryVersion이 바뀌면(담기·플레이리스트 만들기) 전부 버려요.
 */

/** 사이드바·보관함 플레이리스트 탭이 같은 캐시를 써요 */
export const LIBRARY_PLAYLISTS_KEY = "library-playlists"
export const LIBRARY_SONGS_KEY = "library-songs"
export const LIBRARY_RECENT_KEY = "recent-tracks"
export const LIBRARY_ADDED_KEY = "library-recently-added"

/** 이 시간 안이면(그리고 목록을 끝까지 받은 뒤라면) 다시 받지 않아요 */
export const ME_CACHE_FRESH_MS = 90_000

type Entry = {
  version: number
  data: unknown
  fetchedAt: number
  /** false면 첫 페이지만 있는 예열·진행 중. 다시 이어서 받아야 해요 */
  complete: boolean
}

const store = new Map<string, Entry>()

type Inflight = {
  promise: Promise<void>
  listeners: Set<(data: unknown) => void>
  latest?: unknown
  /** 연결 직후 예열처럼 첫 페이지만 받는 요청이에요 */
  partial: boolean
}

/** 같은 key로 동시에 두 번 받지 않게 해요 (사이드바+보관함 탭) */
const inflight = new Map<string, Inflight>()

function inflightId(key: string, version: number) {
  return `${key}@${version}`
}

export function readMeCache<T>(key: string, version: number): T | undefined {
  const entry = store.get(key)
  if (!entry || entry.version !== version) return undefined
  return entry.data as T
}

export function isMeCacheFresh(key: string, version: number, maxAgeMs = ME_CACHE_FRESH_MS): boolean {
  const entry = store.get(key)
  if (!entry || entry.version !== version || !entry.complete) return false
  return Date.now() - entry.fetchedAt < maxAgeMs
}

export function writeMeCache(key: string, version: number, data: unknown, complete = true) {
  store.set(key, { version, data, fetchedAt: Date.now(), complete })
}

export function clearMeCache() {
  store.clear()
  inflight.clear()
}

/**
 * 진행형 로더가 같은 key를 공유할 때 한 번만 네트워크로 받고,
 * push는 모든 구독자에게 보내요.
 * 예열(첫 페이지만)은 completeOnFinish: false 로 두어 나중에 나머지를 이어 받아요.
 */
export function shareMeProgressiveLoad<T>(
  key: string,
  version: number,
  run: (push: (data: T) => void) => Promise<void>,
  onPush: (data: T) => void,
  options?: { completeOnFinish?: boolean }
): Promise<void> {
  const id = inflightId(key, version)
  const completeOnFinish = options?.completeOnFinish !== false
  const existing = inflight.get(id)
  if (existing) {
    if (existing.latest !== undefined) onPush(existing.latest as T)
    existing.listeners.add(onPush as (data: unknown) => void)
    const joined = existing.promise.finally(() => {
      existing.listeners.delete(onPush as (data: unknown) => void)
    })
    // 첫 페이지만 받는 예열에 붙었으면, 끝난 뒤 나머지를 이어서 받아요. 안 그러면 25개에서 멈춰요
    if (existing.partial && completeOnFinish) {
      return joined
        .catch(() => undefined)
        .then(() => shareMeProgressiveLoad(key, version, run, onPush, options))
    }
    return joined
  }

  const listeners = new Set<(data: unknown) => void>([onPush as (data: unknown) => void])
  const entry: Inflight = { promise: Promise.resolve(), listeners, partial: !completeOnFinish }
  inflight.set(id, entry)

  entry.promise = run((data) => {
    entry.latest = data
    writeMeCache(key, version, data, false)
    for (const listener of listeners) listener(data)
  })
    .then(() => {
      if (completeOnFinish && entry.latest !== undefined) {
        writeMeCache(key, version, entry.latest, true)
      }
    })
    .finally(() => {
      inflight.delete(id)
    })

  return entry.promise
}
