/**
 * 보관함 목록 캐시.
 * 탭을 나갔다 와도 바로 보여주고, 뒤에서 최신으로 바꿔요 (SWR).
 * 다 받은 목록은 기기(localStorage)에도 남겨서, 새로고침하거나 앱을 다시 열어도 바로 보여 줘요.
 * 기기에서 꺼낸 목록은 오래된 것으로 보고 늘 다시 받아요.
 * libraryVersion이 바뀌면(담기·플레이리스트 만들기) 메모리는 버리고, 연결을 해제하면 기기 것까지 지워요.
 * 디스크 키에 사용자 지문을 붙여서, 계정을 바꿔도 이전 사람 보관함이 안 나와요.
 */

/** 사이드바·보관함 플레이리스트 탭이 같은 캐시를 써요 */
export const LIBRARY_PLAYLISTS_KEY = "library-playlists"
export const LIBRARY_SONGS_KEY = "library-songs"
export const LIBRARY_RECENT_KEY = "recent-tracks"
/** v2: entries can be stations now, so the old album/playlist-only disk cache must not be read back */
export const LIBRARY_ADDED_KEY = "library-recently-added-v2"

/** 이 시간 안이면(그리고 목록을 끝까지 받은 뒤라면) 다시 받지 않아요 */
const ME_CACHE_FRESH_MS = 90_000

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

const DISK_PREFIX = "sonnely:me-cache:"
/** 이보다 큰 목록은 기기에 남기지 않아요 (localStorage는 보통 5MB까지예요) */
const DISK_MAX_CHARS = 1_500_000

/** 지금 연결된 Apple 계정의 디스크 구역. 비어 있으면 디스크에 안 읽어요 */
let diskScope = ""

/** Bumped whenever the cache is cleared or the account changes, so older loads cannot write back */
let cacheGeneration = 0

/** Fingerprint of the connected account, empty when signed out */
export function getMeCacheAccount() {
  return diskScope
}

/** Music User Token → localStorage 키용 짧은 지문 (토큰 원문은 안 남겨요) */
export function meCacheUserFingerprint(token: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < token.length; i++) {
    hash ^= token.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

/** 예전에 계정 구분 없이 쓰던 키는 지워요 (다른 사람 목록이 남을 수 있어요) */
function purgeLegacyUnscopedDisk() {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (!key.startsWith(DISK_PREFIX)) continue
      const rest = key.slice(DISK_PREFIX.length)
      if (!rest.includes(":")) window.localStorage.removeItem(key)
    }
  } catch {
    // 지울 수 없으면 그대로 둬요
  }
}

/**
 * 연결한 계정에 맞춰 캐시 구역을 정해요.
 * 계정이 바뀌면 메모리만 비우고, 이전 계정 디스크는 그대로 둬서 다시 로그인하면 바로 보여 줘요.
 * token이 없으면 구역을 비워요 (디스크 읽기·쓰기 안 함).
 */
export function setMeCacheUser(token: string | null | undefined) {
  const next = token?.trim() ? meCacheUserFingerprint(token.trim()) : ""
  if (next === diskScope) return
  cacheGeneration++
  store.clear()
  inflight.clear()
  diskScope = next
  if (next && typeof window !== "undefined") purgeLegacyUnscopedDisk()
}

function diskKey(key: string): string | null {
  if (!diskScope) return null
  return `${DISK_PREFIX}${diskScope}:${key}`
}

function readDisk(key: string): unknown {
  const full = diskKey(key)
  if (!full) return undefined
  try {
    const raw = window.localStorage.getItem(full)
    return raw === null ? undefined : JSON.parse(raw)
  } catch {
    return undefined
  }
}

function writeDisk(key: string, data: unknown) {
  const full = diskKey(key)
  if (!full) return
  try {
    const raw = JSON.stringify(data)
    if (raw.length > DISK_MAX_CHARS) window.localStorage.removeItem(full)
    else window.localStorage.setItem(full, raw)
  } catch {
    // 저장이 막혔거나 가득 차면 메모리에만 둬요
  }
}

function clearDisk() {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith(DISK_PREFIX)) window.localStorage.removeItem(key)
    }
  } catch {
    // 지울 수 없으면 그대로 둬요
  }
}

/** 메모리에 없으면 기기에 남긴 목록을 꺼내 와요. 오래된 것으로 표시해서(fetchedAt 0) 다시 받게 해요 */
function entryFor(key: string, version: number): Entry | undefined {
  const entry = store.get(key)
  if (entry?.version === version) return entry
  if (typeof window === "undefined") return undefined
  const data = readDisk(key)
  if (data === undefined) return undefined
  const restored = { version, data, fetchedAt: 0, complete: true }
  store.set(key, restored)
  return restored
}

function inflightId(key: string, version: number) {
  return `${key}@${version}`
}

export function readMeCache<T>(key: string, version: number): T | undefined {
  return entryFor(key, version)?.data as T | undefined
}

export function isMeCacheFresh(key: string, version: number, maxAgeMs = ME_CACHE_FRESH_MS): boolean {
  const entry = entryFor(key, version)
  if (!entry?.complete) return false
  return Date.now() - entry.fetchedAt < maxAgeMs
}

export function writeMeCache(key: string, version: number, data: unknown, complete = true) {
  store.set(key, { version, data, fetchedAt: Date.now(), complete })
  if (complete) writeDisk(key, data)
}

/**
 * 메모리 캐시를 비워요. 보관함이 바뀌었을 때(담기 등)는 기기 것을 남겨 두고 바로 보여 준 뒤 새로 받아요.
 * 연결 해제·토큰 만료처럼 다른 사람 보관함일 수 있을 때는 forgetDevice로 기기 것까지 지워요.
 */
export function clearMeCache({ forgetDevice = false }: { forgetDevice?: boolean } = {}) {
  cacheGeneration++
  store.clear()
  inflight.clear()
  if (forgetDevice) {
    clearDisk()
    diskScope = ""
  }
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
  const generation = cacheGeneration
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
        .then(() => {
          if (generation !== cacheGeneration) return
          return shareMeProgressiveLoad(key, version, run, onPush, options)
        })
    }
    return joined
  }

  const listeners = new Set<(data: unknown) => void>([onPush as (data: unknown) => void])
  const entry: Inflight = { promise: Promise.resolve(), listeners, partial: !completeOnFinish }
  inflight.set(id, entry)

  entry.promise = run((data) => {
    // A load started before a library change or account switch must not restore old data
    if (generation !== cacheGeneration) return
    entry.latest = data
    // 다 받아 둔 목록이 있으면 받는 도중의 짧은 목록으로 덮지 않아요 (다 받으면 한 번에 바꿔요)
    if (!store.get(key)?.complete) writeMeCache(key, version, data, false)
    for (const listener of listeners) listener(data)
  })
    .then(
      () => {
        if (generation !== cacheGeneration) return
        if (completeOnFinish && entry.latest !== undefined) {
          writeMeCache(key, version, entry.latest, true)
        }
      },
      (error: unknown) => {
        if (generation !== cacheGeneration) return
        throw error
      }
    )
    .finally(() => {
      if (inflight.get(id) === entry) inflight.delete(id)
    })

  return entry.promise
}
