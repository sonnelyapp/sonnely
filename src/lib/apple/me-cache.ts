/**
 * 보관함 목록 메모리 캐시.
 * 탭을 나갔다 와도 바로 보여주고, 뒤에서 최신으로 바꿔요 (SWR).
 * libraryVersion이 바뀌면(담기·플레이리스트 만들기) 전부 버려요.
 */

/** 사이드바·보관함 플레이리스트 탭이 같은 캐시를 써요 */
export const LIBRARY_PLAYLISTS_KEY = "library-playlists"

type Entry = { version: number; data: unknown }

const store = new Map<string, Entry>()

export function readMeCache<T>(key: string, version: number): T | undefined {
  const entry = store.get(key)
  if (!entry || entry.version !== version) return undefined
  return entry.data as T
}

export function writeMeCache(key: string, version: number, data: unknown) {
  store.set(key, { version, data })
}

export function clearMeCache() {
  store.clear()
}
