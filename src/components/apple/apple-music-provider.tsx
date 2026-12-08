"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

import {
  AppleMusicUnavailableError,
  loadMusicKit,
  type MusicKitInstance,
} from "@/lib/apple/musickit-client"

export type AppleMusicStatus =
  /** MusicKit 준비 중 */
  | "loading"
  /** 서버에 Apple Music 키가 없어요 (Apple Developer 가입 전) */
  | "unavailable"
  /** Apple 스크립트를 못 받았거나 설정에 실패했어요 */
  | "error"
  | "ready"

type AppleMusicValue = {
  status: AppleMusicStatus
  music: MusicKitInstance | null
  /** Apple ID로 연결했는지. 연결해야 전곡 재생과 내 보관함을 쓸 수 있어요 */
  authorized: boolean
  connect: () => Promise<void>
  disconnect: () => Promise<void>
  /** 보관함을 바꿀 때마다 1씩 올라요. 보관함 목록은 이 값이 바뀌면 다시 불러와요 */
  libraryVersion: number
  libraryChanged: () => void
}

const AppleMusicContext = createContext<AppleMusicValue | null>(null)

/** 앱 전체에서 MusicKit 하나를 같이 써요 */
export function AppleMusicProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AppleMusicStatus>("loading")
  const [music, setMusic] = useState<MusicKitInstance | null>(null)
  const [authorized, setAuthorized] = useState(false)
  const [libraryVersion, setLibraryVersion] = useState(0)
  const libraryChanged = useCallback(() => setLibraryVersion((v) => v + 1), [])

  useEffect(() => {
    let alive = true
    loadMusicKit()
      .then((instance) => {
        if (!alive) return
        setMusic(instance)
        setAuthorized(instance.isAuthorized)
        setStatus("ready")
      })
      .catch((error: unknown) => {
        if (!alive) return
        if (error instanceof AppleMusicUnavailableError) {
          setStatus("unavailable")
        } else {
          console.error(error)
          setStatus("error")
        }
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!music) return
    const onChange = () => setAuthorized(music.isAuthorized)
    music.addEventListener("authorizationStatusDidChange", onChange)
    return () => music.removeEventListener("authorizationStatusDidChange", onChange)
  }, [music])

  const connect = useCallback(async () => {
    if (!music) return
    try {
      await music.authorize()
    } catch {
      // 창을 닫았거나 거절했어요. 연결 안 된 상태 그대로예요
    }
    setAuthorized(music.isAuthorized)
  }, [music])

  const disconnect = useCallback(async () => {
    if (!music) return
    music.stop()
    await music.unauthorize()
    setAuthorized(false)
  }, [music])

  const value = useMemo(
    () => ({ status, music, authorized, connect, disconnect, libraryVersion, libraryChanged }),
    [status, music, authorized, connect, disconnect, libraryVersion, libraryChanged]
  )

  return <AppleMusicContext.Provider value={value}>{children}</AppleMusicContext.Provider>
}

export function useAppleMusic(): AppleMusicValue {
  const ctx = useContext(AppleMusicContext)
  if (!ctx) throw new Error("useAppleMusic은 AppleMusicProvider 안에서만 쓸 수 있어요")
  return ctx
}
