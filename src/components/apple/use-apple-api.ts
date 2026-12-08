"use client"

import { useEffect, useRef, useState } from "react"

import type { MusicKitInstance } from "@/lib/apple/musickit-client"
import type { AmList } from "@/lib/apple/types"
import { useAppleMusic } from "./apple-music-provider"

export type ApiState<T> =
  | { status: "loading" }
  /** Apple ID 연결이 필요해요 (또는 서버에 키가 없어요) */
  | { status: "signed-out" }
  | { status: "error" }
  | { status: "done"; data: T }

/**
 * 내 보관함처럼 Apple ID 연결이 필요한 것을 브라우저에서 불러와요.
 * key 가 바뀌거나 보관함에 무언가를 담으면 다시 불러와요. key 가 null 이면 부르지 않아요.
 */
export function useAppleLoader<T>(
  key: string | null,
  load: (music: MusicKitInstance) => Promise<T>
): ApiState<T> {
  const { status, music, authorized, libraryVersion } = useAppleMusic()
  const [result, setResult] = useState<{ key: string; state: ApiState<T> } | null>(null)
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    if (!music || !authorized || !key) return
    let alive = true
    loadRef
      .current(music)
      .then((data) => {
        if (alive) setResult({ key, state: { status: "done", data } })
      })
      .catch((error: unknown) => {
        console.error(error)
        if (alive) setResult({ key, state: { status: "error" } })
      })
    return () => {
      alive = false
    }
    // libraryVersion: 담기·플레이리스트 만들기 뒤에 목록을 새로 받아요
  }, [music, authorized, key, libraryVersion])

  if (status === "loading") return { status: "loading" }
  if (status !== "ready" || !authorized) return { status: "signed-out" }
  if (!key) return { status: "loading" }
  return result?.key === key ? result.state : { status: "loading" }
}

/** Apple Music API 한 번 부르기 */
export function useAppleApi<T>(
  path: string | null,
  query?: Record<string, string | number>
): ApiState<T> {
  const key = path ? `${path}?${new URLSearchParams(query as Record<string, string>)}` : null
  return useAppleLoader(key, async (music) => (await music.api.music<T>(path ?? "", query)).data)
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
    const { data } = await music.api.music<AmList<T>>(path, { ...query, limit, offset })
    items.push(...data.data)
    if (!data.next || data.data.length < limit) break
  }
  return items
}
