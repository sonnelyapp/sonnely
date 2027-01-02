"use client"

import { useSyncExternalStore } from "react"

import { useT } from "@/lib/i18n/locale"
import { GlassButton } from "./glass-button"

function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange)
  return () => document.removeEventListener("fullscreenchange", onChange)
}
const subscribeNothing = () => () => {}

const toggle = () => {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
  else void document.documentElement.requestFullscreen().catch(() => undefined)
}

/** Hidden where the browser has no full screen, such as Safari on iPhone */
export function FullscreenButton() {
  const active = useSyncExternalStore(subscribeFullscreen, () => document.fullscreenElement !== null, () => false)
  const supported = useSyncExternalStore(subscribeNothing, () => document.fullscreenEnabled, () => false)
  const t = useT().nowPlaying
  if (!supported) return null
  return (
    <GlassButton
      icon={active ? "arrows-in-simple" : "arrows-out-simple"}
      label={active ? t.exitFullscreen : t.fullscreen}
      onClick={toggle}
    />
  )
}
