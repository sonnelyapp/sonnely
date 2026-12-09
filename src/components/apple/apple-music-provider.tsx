"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

import { clearMeCache } from "@/lib/apple/me-cache"
import {
  clearRememberedMusicUserToken,
  rememberMusicUserToken,
  resolveMusicUserToken,
} from "@/lib/apple/me-client"
import {
  AppleMusicUnavailableError,
  loadMusicKit,
  type MusicKitInstance,
} from "@/lib/apple/musickit-client"
import { probeLibraryAccess } from "@/lib/apple/music-request"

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
  /** 깨진 토큰을 지우고 로그인 창을 다시 열어요 */
  reconnect: () => Promise<void>
  disconnect: () => Promise<void>
  /** 보관함을 바꿀 때마다 1씩 올라요. 보관함 목록은 이 값이 바뀌면 다시 불러와요 */
  libraryVersion: number
  libraryChanged: () => void
}

const AppleMusicContext = createContext<AppleMusicValue | null>(null)

/** 예전에 저장된 토큰이 깨져 있으면 연결을 풀어요. Apple 일시 장애(500)면 연결은 유지해요 */
async function dropBrokenAuth(music: MusicKitInstance): Promise<boolean> {
  if (!music.isAuthorized) {
    clearRememberedMusicUserToken()
    return false
  }
  try {
    rememberMusicUserToken(await resolveMusicUserToken(music))
  } catch {
    // isAuthorized인데 토큰이 없으면 아래에서 auth로 나와요
  }
  const access = await probeLibraryAccess(music)
  if (access !== "auth") return true
  clearRememberedMusicUserToken()
  await music.unauthorize()
  return false
}

export function AppleMusicProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AppleMusicStatus>("loading")
  const [music, setMusic] = useState<MusicKitInstance | null>(null)
  const [authorized, setAuthorized] = useState(false)
  const [libraryVersion, setLibraryVersion] = useState(0)
  const libraryChanged = useCallback(() => {
    clearMeCache()
    setLibraryVersion((v) => v + 1)
  }, [])

  useEffect(() => {
    let alive = true
    loadMusicKit()
      .then(async (instance) => {
        const ok = await dropBrokenAuth(instance)
        if (!alive) return
        setMusic(instance)
        setAuthorized(ok)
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
      rememberMusicUserToken(await music.authorize())
    } catch {
      // 창을 닫았거나 거절했어요. 연결 안 된 상태 그대로예요
    }
    if (!music.isAuthorized) {
      clearRememberedMusicUserToken()
      setAuthorized(false)
      return
    }
    try {
      rememberMusicUserToken(await resolveMusicUserToken(music))
    } catch {
      clearRememberedMusicUserToken()
      setAuthorized(false)
      return
    }
    const access = await probeLibraryAccess(music)
    if (access === "auth") {
      clearRememberedMusicUserToken()
      await music.unauthorize()
      setAuthorized(false)
      return
    }
    // Apple Cloud Library 500이어도 연결·재생은 유지해요
    setAuthorized(true)
    libraryChanged()
  }, [music, libraryChanged])

  const reconnect = useCallback(async () => {
    if (!music) return
    music.stop()
    clearRememberedMusicUserToken()
    try {
      await music.unauthorize()
    } catch {
      // 이미 끊긴 토큰이면 여기로 와요
    }
    setAuthorized(false)
    await connect()
  }, [music, connect])

  const disconnect = useCallback(async () => {
    if (!music) return
    music.stop()
    clearRememberedMusicUserToken()
    clearMeCache()
    await music.unauthorize()
    setAuthorized(false)
  }, [music])

  const value = useMemo(
    () => ({
      status,
      music,
      authorized,
      connect,
      reconnect,
      disconnect,
      libraryVersion,
      libraryChanged,
    }),
    [status, music, authorized, connect, reconnect, disconnect, libraryVersion, libraryChanged]
  )

  return <AppleMusicContext.Provider value={value}>{children}</AppleMusicContext.Provider>
}

export function useAppleMusic(): AppleMusicValue {
  const ctx = useContext(AppleMusicContext)
  if (!ctx) throw new Error("useAppleMusic은 AppleMusicProvider 안에서만 쓸 수 있어요")
  return ctx
}
