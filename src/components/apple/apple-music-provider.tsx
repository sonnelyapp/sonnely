"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"

import { clearLibrarySessionHints } from "@/lib/apple/library"
import { prefetchLibraryWarm } from "@/lib/apple/library-prefetch"
import { clearMeCache, setMeCacheUser } from "@/lib/apple/me-cache"
import {
  clearRememberedMusicUserToken,
  rememberMusicUserToken,
  resolveMusicUserToken,
} from "@/lib/apple/me-client"
import {
  AppleMusicUnavailableError,
  loadMusicKit,
  type MusicKitInstance,
  refreshDeveloperToken,
} from "@/lib/apple/musickit-client"
import { probeLibraryAccess } from "@/lib/apple/music-request"

type AppleMusicStatus =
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
  connect: () => Promise<boolean>
  /** 깨진 토큰을 지우고 로그인 창을 다시 열어요 */
  reconnect: () => Promise<void>
  disconnect: () => Promise<void>
  /** 보관함을 바꿀 때마다 1씩 올라요. 보관함 목록은 이 값이 바뀌면 다시 불러와요 */
  libraryVersion: number
  libraryChanged: () => void
  /** 연결해 두었던 Apple Music이 끊겼는지 (토큰 만료·Apple에서 해제 등). 화면 위에 알림을 띄워요 */
  connectionLost: boolean
  dismissConnectionLost: () => void
  /** 보관함·재생에서 401/403을 받으면 불러요. 정말 끊겼는지 한 번 더 확인하고 알림을 띄워요 */
  reportAuthError: () => void
}

const AppleMusicContext = createContext<AppleMusicValue | null>(null)

/**
 * 토큰만 확인하고 바로 연결로 쳐요. 보관함 probe는 화면을 막지 않게 뒤에서 해요.
 * Apple 일시 장애(500)면 연결은 유지해요.
 */
async function hasUsableAuth(music: MusicKitInstance): Promise<boolean> {
  if (!music.isAuthorized) {
    clearRememberedMusicUserToken()
    setMeCacheUser(null)
    return false
  }
  try {
    const token = await resolveMusicUserToken(music)
    rememberMusicUserToken(token)
    setMeCacheUser(token)
    return true
  } catch {
    clearRememberedMusicUserToken()
    setMeCacheUser(null)
    return false
  }
}

/**
 * 보관함 확인이 auth 로 실패하면 정말 로그인이 깨졌는지 보고, 깨졌으면 연결을 끊어요.
 * 6시간짜리 개발자 토큰이 만료돼도 Apple 은 401 을 줘요. 그래서 끊기 전에 개발자 토큰을 새로 받아 넣고
 * 한 번 더 확인해요. 새 토큰으로도 auth 일 때만 사용자 로그인이 깨진 거예요.
 */
async function revokeIfAuthBroken(music: MusicKitInstance): Promise<boolean> {
  if ((await probeLibraryAccess(music)) !== "auth") return false
  // 새 개발자 토큰을 못 받았거나 못 넣었으면 확인할 수 없으니 연결은 그대로 둬요
  if (!(await refreshDeveloperToken(music, { force: true }))) return false
  if ((await probeLibraryAccess(music)) !== "auth") return false
  clearRememberedMusicUserToken()
  clearLibrarySessionHints()
  clearMeCache({ forgetDevice: true })
  setMeCacheUser(null)
  await music.unauthorize()
  return true
}

/**
 * 이 기기에서 Apple Music을 연결해 둔 적이 있는지. 연결이 풀렸을 때 "끊겼어요"를 띄울지 정하려고 기억해요.
 * 처음부터 연결 안 한 사람에게는 알림을 안 띄워요. 직접 연결 해제하면 지워요.
 */
const WAS_CONNECTED_KEY = "sonnely:apple-connected"

function readWasConnected(): boolean {
  try {
    return window.localStorage.getItem(WAS_CONNECTED_KEY) === "1"
  } catch {
    return false
  }
}

function writeWasConnected(on: boolean) {
  try {
    if (on) window.localStorage.setItem(WAS_CONNECTED_KEY, "1")
    else window.localStorage.removeItem(WAS_CONNECTED_KEY)
  } catch {
    // 저장이 막힌 브라우저면 이번 방문 동안만 알아요
  }
}

export function AppleMusicProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AppleMusicStatus>("loading")
  const [music, setMusic] = useState<MusicKitInstance | null>(null)
  const [authorized, setAuthorized] = useState(false)
  const [libraryVersion, setLibraryVersion] = useState(0)
  const [connectionLost, setConnectionLost] = useState(false)
  /** 직접 연결 해제·다시 연결하는 중이면 끊김 알림을 안 띄워요 */
  const leavingRef = useRef(false)
  /** 끊김 확인(probe)이 이미 돌고 있으면 또 하지 않아요 */
  const checkingRef = useRef(false)

  /** 연결이 끊겼어요: 연결 상태를 내리고, 전에 연결해 둔 사람이면 알림을 띄워요 */
  const lose = useCallback(() => {
    setAuthorized(false)
    if (!leavingRef.current && readWasConnected()) setConnectionLost(true)
  }, [])
  const dismissConnectionLost = useCallback(() => setConnectionLost(false), [])
  const libraryChanged = useCallback(() => {
    clearMeCache()
    setLibraryVersion((v) => v + 1)
  }, [])

  useEffect(() => {
    let alive = true
    loadMusicKit()
      .then(async (instance) => {
        const ok = await hasUsableAuth(instance)
        if (!alive) return
        setMusic(instance)
        setAuthorized(ok)
        setStatus("ready")
        if (ok) {
          writeWasConnected(true)
          void revokeIfAuthBroken(instance).then((revoked) => {
            if (!alive || !revoked) return
            lose()
          })
        } else if (readWasConnected()) {
          // 지난번엔 연결돼 있었는데 이번엔 풀려 있어요 (토큰 만료 등)
          setConnectionLost(true)
        }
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
  }, [lose])

  useEffect(() => {
    if (!music) return
    const onChange = () => {
      if (music.isAuthorized) {
        setAuthorized(true)
        setConnectionLost(false)
      } else {
        lose()
      }
    }
    music.addEventListener("authorizationStatusDidChange", onChange)
    return () => music.removeEventListener("authorizationStatusDidChange", onChange)
  }, [music, lose])

  const reportAuthError = useCallback(() => {
    if (!music || !music.isAuthorized || checkingRef.current) return
    checkingRef.current = true
    void revokeIfAuthBroken(music)
      .then((revoked) => {
        if (revoked) lose()
      })
      .finally(() => {
        checkingRef.current = false
      })
  }, [music, lose])

  // 연결되면 보관함 첫 페이지를 미리 받아 /library 진입을 빠르게 해요
  useEffect(() => {
    if (status !== "ready" || !music || !authorized) return
    prefetchLibraryWarm(music, libraryVersion)
  }, [status, music, authorized, libraryVersion])

  /** Returns whether the login finished with a usable user token. */
  const connect = useCallback(async (): Promise<boolean> => {
    if (!music) return false
    try {
      rememberMusicUserToken(await music.authorize())
    } catch {
      // 창을 닫았거나 거절했어요. 연결 안 된 상태 그대로예요
    }
    if (!music.isAuthorized) {
      clearRememberedMusicUserToken()
      setMeCacheUser(null)
      setAuthorized(false)
      return false
    }
    let token: string
    try {
      token = await resolveMusicUserToken(music)
      rememberMusicUserToken(token)
    } catch {
      clearRememberedMusicUserToken()
      setMeCacheUser(null)
      setAuthorized(false)
      return false
    }
    // probe는 뒤에서. 화면·보관함 예열을 막지 않아요
    clearLibrarySessionHints()
    setMeCacheUser(token)
    setAuthorized(true)
    setConnectionLost(false)
    writeWasConnected(true)
    libraryChanged()
    void revokeIfAuthBroken(music).then((revoked) => {
      if (revoked) lose()
    })
    return true
  }, [music, libraryChanged, lose])

  const reconnect = useCallback(async () => {
    if (!music) return
    setConnectionLost(false)
    leavingRef.current = true
    music.stop()
    clearRememberedMusicUserToken()
    clearLibrarySessionHints()
    clearMeCache({ forgetDevice: true })
    setMeCacheUser(null)
    try {
      await music.unauthorize()
    } catch {
      // 이미 끊긴 토큰이면 여기로 와요
    } finally {
      leavingRef.current = false
    }
    setAuthorized(false)
    const connected = await connect()
    // A cancelled login, or a login without a usable user token, leaves the account disconnected.
    if (!connected && readWasConnected()) setConnectionLost(true)
  }, [music, connect])

  const disconnect = useCallback(async () => {
    if (!music) return
    // 직접 해제한 거라 끊김 알림은 안 띄워요
    writeWasConnected(false)
    setConnectionLost(false)
    leavingRef.current = true
    music.stop()
    clearRememberedMusicUserToken()
    clearLibrarySessionHints()
    clearMeCache({ forgetDevice: true })
    setMeCacheUser(null)
    try {
      await music.unauthorize()
    } catch {
      // The token may already be invalid.
    } finally {
      leavingRef.current = false
    }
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
      connectionLost,
      dismissConnectionLost,
      reportAuthError,
    }),
    [
      status,
      music,
      authorized,
      connect,
      reconnect,
      disconnect,
      libraryVersion,
      libraryChanged,
      connectionLost,
      dismissConnectionLost,
      reportAuthError,
    ]
  )

  return <AppleMusicContext.Provider value={value}>{children}</AppleMusicContext.Provider>
}

export function useAppleMusic(): AppleMusicValue {
  const ctx = useContext(AppleMusicContext)
  if (!ctx) throw new Error("useAppleMusic은 AppleMusicProvider 안에서만 쓸 수 있어요")
  return ctx
}
