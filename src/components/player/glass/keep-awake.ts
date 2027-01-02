"use client"

import { useEffect, useSyncExternalStore } from "react"

import { storedFlag } from "@/lib/stored-setting"

export const keepAwake = storedFlag("sonnely:keep-awake", false)

const subscribeNothing = () => () => {}
export function useKeepAwakeSupported(): boolean {
  return useSyncExternalStore(subscribeNothing, () => "wakeLock" in navigator, () => false)
}

/** Stops the display from turning off while music plays on the now playing screen */
export function useKeepAwake(playing: boolean) {
  const on = keepAwake.useValue() && playing
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return
    let lock: WakeLockSentinel | null = null
    let alive = true
    const request = () => {
      if (document.visibilityState !== "visible") return
      navigator.wakeLock.request("screen").then(
        (held) => {
          if (!alive) return void held.release()
          // Hiding and showing the window quickly can ask twice
          void lock?.release()
          lock = held
        },
        () => undefined
      )
    }
    request()
    // The browser drops the lock when the window is hidden
    document.addEventListener("visibilitychange", request)
    return () => {
      alive = false
      document.removeEventListener("visibilitychange", request)
      void lock?.release()
    }
  }, [on])
}
