"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { fetchMeJson } from "@/lib/apple/me-client"
import {
  getMeCacheGeneration,
  isMeCacheFresh,
  readMeCache,
  shareMeProgressiveLoad,
  writeMeCache,
} from "@/lib/apple/me-cache"
import type { MusicKitInstance } from "@/lib/apple/musickit-client"
import { isAppleAuthError, withAppleRetry } from "@/lib/apple/music-request"
import type { AmList } from "@/lib/apple/types"
import { useAppleMusic } from "./apple-music-provider"

export type ApiState<T> =
  | { status: "loading" }
  /** Apple ID 연결이 필요해요 (또는 서버에 키가 없어요) */
  | { status: "signed-out" }
  /** 연결은 돼 있는데 Apple이 토큰을 거부해요. 다시 연결해야 해요 */
  | { status: "auth-expired" }
  | { status: "error"; retry: () => void }
  | { status: "done"; data: T }


/**
 * /v1/me 읽기는 fetchMeJson(공식 우선, 실패 시 amp 프록시).
 * 카탈로그 등은 MusicKit 공식 API만 써요.
 */
async function appleGet<T>(
  music: MusicKitInstance,
  path: string,
  query?: Record<string, string | number>
): Promise<T> {
  const me = path.startsWith("/v1/me/") || path.startsWith("v1/me/")
  if (me) return withAppleRetry(() => fetchMeJson<T>(music, path, query))
  return withAppleRetry(async () => (await music.api.music<T>(path, query)).data)
}

function warnLoadError(error: unknown) {
  // Next 개발 오버레이가 console.error를 잡아 전체 화면으로 띄워서 warn만 써요
  console.warn(error)
}

/**
 * 내 보관함처럼 Apple ID 연결이 필요한 것을 브라우저에서 불러와요.
 * 같은 key·libraryVersion이면 기억해 둔 목록을 바로 보여 주고, 신선하면 다시 안 받아요.
 */
export function useAppleLoader<T>(
  key: string | null,
  load: (music: MusicKitInstance) => Promise<T>
): ApiState<T> {
  const { status, music, authorized, libraryVersion, reportAuthError } = useAppleMusic()
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ key: string; attempt: number; state: ApiState<T> } | null>(null)
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    if (!music || !authorized || !key) return
    let alive = true
    const hadCache = readMeCache<T>(key, libraryVersion) !== undefined
    const fresh = attempt === 0 && isMeCacheFresh(key, libraryVersion)
    if (fresh) return

    const generation = getMeCacheGeneration()
    loadRef
      .current(music)
      .then((data) => {
        // Skip the cache write if the library changed or the account switched while loading
        if (generation === getMeCacheGeneration()) writeMeCache(key, libraryVersion, data)
        if (alive) setResult({ key, attempt, state: { status: "done", data } })
      })
      .catch((error: unknown) => {
        warnLoadError(error)
        if (!alive) return
        if (isAppleAuthError(error)) {
          // probe 로 진짜 만료일 때만 연결을 내려요. 캐시가 있으면 그동안 목록은 유지해요
          reportAuthError()
          if (hadCache) return
          setResult({ key, attempt, state: { status: "auth-expired" } })
          return
        }
        if (hadCache) return
        setResult({ key, attempt, state: { status: "error", retry } })
      })
    return () => {
      alive = false
    }
  }, [music, authorized, key, libraryVersion, attempt, retry, reportAuthError])

  if (status === "loading") return { status: "loading" }
  if (status !== "ready" || !authorized) return { status: "signed-out" }
  if (!key) return { status: "loading" }
  if (result?.key === key && result.attempt === attempt) return result.state
  const cached = readMeCache<T>(key, libraryVersion)
  if (cached !== undefined) return { status: "done", data: cached }
  return { status: "loading" }
}

/**
 * 첫 페이지가 오는 순간 그리고, 나머지는 뒤에서 이어 붙여요.
 * 같은 key는 한 번만 네트워크로 받아요. 신선한 캐시면 다시 안 받아요.
 */
export function useAppleProgressiveLoader<T>(
  key: string | null,
  load: (music: MusicKitInstance, push: (data: T) => void) => Promise<void>
): ApiState<T> {
  const { status, music, authorized, libraryVersion, reportAuthError } = useAppleMusic()
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ key: string; attempt: number; state: ApiState<T> } | null>(null)
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    if (!music || !authorized || !key) return
    let alive = true
    // 이미 보여 줄 목록(지난번에 다 받은 것)이 있으면, 새로 받는 동안은 그대로 두고 다 받은 뒤 한 번에 바꿔요.
    // 안 그러면 500곡이 25곡으로 줄었다가 다시 늘어나요
    const hadList = readMeCache<T>(key, libraryVersion) !== undefined
    let sawData = hadList
    let latest: { data: T } | null = null
    const fresh = attempt === 0 && isMeCacheFresh(key, libraryVersion)
    if (fresh) return

    const onPush = (data: T) => {
      sawData = true
      latest = { data }
      if (alive && !hadList) setResult({ key, attempt, state: { status: "done", data } })
    }

    shareMeProgressiveLoad(key, libraryVersion, (push) => loadRef.current(music, push), onPush)
      .then(() => {
        if (alive && hadList && latest) setResult({ key, attempt, state: { status: "done", data: latest.data } })
      })
      .catch((error: unknown) => {
        warnLoadError(error)
        if (!alive) return
        if (isAppleAuthError(error)) {
          // probe 로 진짜 만료일 때만 연결을 내려요. 이미 그린 목록은 유지해요
          reportAuthError()
          if (sawData) return
          setResult({ key, attempt, state: { status: "auth-expired" } })
          return
        }
        if (sawData) return
        setResult({ key, attempt, state: { status: "error", retry } })
      })

    return () => {
      alive = false
    }
  }, [music, authorized, key, libraryVersion, attempt, retry, reportAuthError])

  if (status === "loading") return { status: "loading" }
  if (status !== "ready" || !authorized) return { status: "signed-out" }
  if (!key) return { status: "loading" }
  if (result?.key === key && result.attempt === attempt) return result.state
  const cached = readMeCache<T>(key, libraryVersion)
  if (cached !== undefined) return { status: "done", data: cached }
  return { status: "loading" }
}

type MePageOptions<TItem, TOut> = {
  path: string
  query?: Record<string, string | number>
  /** 첫 요청 크기. 작을수록 화면이 빨리 떠요 */
  firstPageSize?: number
  pageSize?: number
  maxItems: number
  map: (items: TItem[]) => TOut
  merge: (prev: TOut, page: TOut) => TOut
  empty: TOut
}

/** /v1/me 목록을 페이지 단위로 받아 push해요 */
export async function loadMePages<TItem, TOut>(
  music: MusicKitInstance,
  push: (data: TOut) => void,
  options: MePageOptions<TItem, TOut>
): Promise<void> {
  const firstLimit = options.firstPageSize ?? options.pageSize ?? 25
  const nextLimit = options.pageSize ?? 100
  let acc = options.empty
  let first = true
  let offset = 0
  let limit = firstLimit

  while (offset < options.maxItems) {
    const data = await appleGet<AmList<TItem>>(music, options.path, {
      ...options.query,
      limit,
      offset,
    })
    const page = options.map(data.data)
    acc = first ? page : options.merge(acc, page)
    first = false
    push(acc)
    offset += data.data.length
    if (!data.next || data.data.length === 0) break
    limit = nextLimit
  }
}

export function useAppleApi<T>(
  path: string | null,
  query?: Record<string, string | number>
): ApiState<T> {
  const key = path ? `${path}?${new URLSearchParams(query as Record<string, string>)}` : null
  return useAppleLoader(key, async (music) => appleGet<T>(music, path ?? "", query))
}

/** 여러 쪽으로 나뉜 목록을 maxItems 개까지 이어서 불러와요 (/v1/me 는 공식 우선) */
export async function fetchAllPages<T>(
  music: MusicKitInstance,
  path: string,
  query: Record<string, string | number>,
  maxItems: number
): Promise<T[]> {
  const limit = Number(query.limit ?? 100)
  const items: T[] = []
  let offset = 0
  while (offset < maxItems) {
    const data = await appleGet<AmList<T>>(music, path, { ...query, limit, offset })
    items.push(...data.data)
    if (!data.next || data.data.length === 0) break
    offset += data.data.length
  }
  return items
}

/** 단건 /v1/me 조회 (앨범 상세 등). 공식 우선, 필요 시 amp 프록시 */
export async function fetchMeResource<T>(
  music: MusicKitInstance,
  path: string,
  query?: Record<string, string | number>
): Promise<T> {
  return appleGet<T>(music, path, query)
}
