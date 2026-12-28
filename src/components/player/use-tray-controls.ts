"use client"

import { useEffect } from "react"

type Controls = { toggle: () => void; next: () => void; prev: () => void }

/** Play, next and previous in the desktop app's tray menu arrive as sonnely:media events (desktop/src-tauri/src/tray.rs) */
export function useTrayControls({ toggle, next, prev }: Controls) {
  useEffect(() => {
    const onMedia = (event: Event) => {
      const action = (event as CustomEvent<string>).detail
      if (action === "toggle") toggle()
      else if (action === "next") next()
      else if (action === "previous") prev()
    }
    window.addEventListener("sonnely:media", onMedia)
    return () => window.removeEventListener("sonnely:media", onMedia)
  }, [toggle, next, prev])
}
