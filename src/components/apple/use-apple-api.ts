"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import type { MusicKitInstance } from "@/lib/apple/musickit-client"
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

function errorName(error: unknown): string {
  if (error && typeof error === "object" && "name" in error) return String((error as { name: unknown }).name)
  return ""
}

function errorText(error: unknown): string {
  if (error instanceof Error) return `${error.name} ${error.message}`
  return String(error)
}

/** Apple 쪽 일시 장애. 잠깐 기다렸다 다시 부르면 될 때가 있어요 */
function isTransientAppleError(error: unknown): boolean {
  const name = errorName(error)
  if (name === "SERVER_ERROR" || name === "SERVICE_UNAVAILABLE" || name === "NETWORK_ERROR") return true
  return /\b(500|502|503|504)\b/.test(errorText(error))
}

/** 사용자 토큰이 없거나 만료·거부된 경우 */
function isAppleAuthError(error: unknown): boolean {
  const name = errorName(error)
  if (
    name === "ACCESS_DENIED" ||
    name === "UNAUTHORIZED_ERROR" ||
    name === "AUTHORIZATION_ERROR" ||
    name === "TOKEN_EXPIRED"
  ) {
    return true
  }
  return /\b(401|403)\b/.test(errorText(error))
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

/** Apple 일시 오류면 최대 3번까지 다시 시도해요 */
export async function withAppleRetry<T>(run: () => Promise<T>): Promise<T> {
  let last: unknown
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await run()
    } catch (error) {
      last = error
      if (isAppleAuthError(error) || !isTransientAppleError(error) || attempt === 2) throw error
      await wait(400 * 2 ** attempt)
    }
  }
  throw last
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
    // 일시 오류 재시도는 fetchAllPages·withAppleRetry를 쓰는 쪽에서 해요
    // attempt가 바뀌면 아래 return 이 loading 으로 보여 줘요 (effect 안에서 setState 안 함)
    loadRef
      .current(music)
      .then((data) => {
        if (alive) setResult({ key, attempt, state: { status: "done", data } })
      })
      .catch((error: unknown) => {
        console.error(error)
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
  return useAppleLoader(key, async (music) =>
    withAppleRetry(async () => (await music.api.music<T>(path ?? "", query)).data)
  )
}

/** 여러 쪽으로 나뉜 목록을 maxItems 개까지 이어서 불러와요 */
export async function fetchAllPages<T>(
  music: MusicKitInstance,
  path: string,
  query: Record<string, string | number>,
  maxItems: number
): Promise<T[]> {
  const limit = Number(query.limit ?? 100)
  const items: T[] = []
  for (let offset = 0; offset < maxItems; offset += limit) {
    const { data } = await withAppleRetry(() =>
      music.api.music<AmList<T>>(path, { ...query, limit, offset })
    )
    items.push(...data.data)
    if (!data.next || data.data.length < limit) break
  }
  return items
}
