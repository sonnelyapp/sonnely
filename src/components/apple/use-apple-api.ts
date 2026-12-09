"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { fetchMeJson } from "@/lib/apple/me-client"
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

export { withAppleRetry } from "@/lib/apple/music-request"

/** /v1/me 는 amp 프록시, 그 외(카탈로그 등)는 MusicKit 공식 API */
async function appleGet<T>(
  music: MusicKitInstance,
  path: string,
  query?: Record<string, string | number>
): Promise<T> {
  const me = path.startsWith("/v1/me/") || path.startsWith("v1/me/")
  if (me) return withAppleRetry(() => fetchMeJson<T>(music, path, query))
  return withAppleRetry(async () => (await music.api.music<T>(path, query)).data)
}

/**
 * 내 보관함처럼 Apple ID 연결이 필요한 것을 브라우저에서 불러와요.
 * key 가 바뀌거나 보관함에 무언가를 담으면 다시 불러와요. key 가 null 이면 부르지 않아요.
 */
export function useAppleLoader<T>(
  key: string | null,
  load: (music: MusicKitInstance) => Promise<T>
): ApiState<T> {
  const { status, music, authorized, libraryVersion } = useAppleMusic()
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
    // attempt가 바뀌면 아래 return 이 loading 으로 보여 줘요 (effect 안에서 setState 안 함)
    loadRef
      .current(music)
      .then((data) => {
        if (alive) setResult({ key, attempt, state: { status: "done", data } })
      })
      .catch((error: unknown) => {
        // Next 개발 오버레이가 console.error를 잡아 전체 화면으로 띄워서 warn만 써요
        console.warn(error)
        if (!alive) return
        if (isAppleAuthError(error)) {
          setResult({ key, attempt, state: { status: "auth-expired" } })
          return
        }
        setResult({ key, attempt, state: { status: "error", retry } })
      })
    return () => {
      alive = false
    }
    // libraryVersion: 담기·플레이리스트 만들기 뒤에 목록을 새로 받아요
  }, [music, authorized, key, libraryVersion, attempt, retry])

  if (status === "loading") return { status: "loading" }
  if (status !== "ready" || !authorized) return { status: "signed-out" }
  if (!key) return { status: "loading" }
  if (result?.key === key && result.attempt === attempt) return result.state
  return { status: "loading" }
}

export function useAppleApi<T>(
  path: string | null,
  query?: Record<string, string | number>
): ApiState<T> {
  const key = path ? `${path}?${new URLSearchParams(query as Record<string, string>)}` : null
  return useAppleLoader(key, async (music) => appleGet<T>(music, path ?? "", query))
}

/** 여러 쪽으로 나뉜 목록을 maxItems 개까지 이어서 불러와요 (/v1/me 는 amp 프록시) */
export async function fetchAllPages<T>(
  music: MusicKitInstance,
  path: string,
  query: Record<string, string | number>,
  maxItems: number
): Promise<T[]> {
  const limit = Number(query.limit ?? 100)
  const items: T[] = []
  for (let offset = 0; offset < maxItems; offset += limit) {
    const data = await appleGet<AmList<T>>(music, path, { ...query, limit, offset })
    items.push(...data.data)
    if (!data.next || data.data.length < limit) break
  }
  return items
}

/** 단건 /v1/me 조회 (앨범 상세 등). amp 프록시를 써요 */
export async function fetchMeResource<T>(
  music: MusicKitInstance,
  path: string,
  query?: Record<string, string | number>
): Promise<T> {
  return appleGet<T>(music, path, query)
}
