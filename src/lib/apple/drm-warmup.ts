import type { MusicKitInstance } from "./musickit-client"

// Match MusicKit v3's AudioPlayer -> MediaExtension._attachSession configuration.
const WIDEVINE_AUDIO_CONFIGURATION: MediaKeySystemConfiguration[] = [{
  initDataTypes: ["cenc", "keyids"],
  audioCapabilities: [{ contentType: "audio/mp4;codecs=\"mp4a.40.2\"" }],
  distinctiveIdentifier: "optional",
  persistentState: "required",
}]

export function createDrmWarmup() {
  const state: { attempted: boolean; keys: MediaKeys | null } = { attempted: false, keys: null }

  return (music: MusicKitInstance): (() => void) => {
    if (typeof window === "undefined" || typeof navigator === "undefined" ||
      (window as Window & { WebKitMediaKeys?: unknown }).WebKitMediaKeys ||
      typeof navigator.requestMediaKeySystemAccess !== "function" || state.keys || state.attempted) return () => {}

    const browserWindow = window
    let disposed = false
    let cancelScheduled: (() => void) | null = null
    const eligible = () => !disposed && music.isAuthorized && !music.previewOnly &&
      !music.isPlaying && !music.nowPlayingItem
    const cancel = () => {
      cancelScheduled?.()
      cancelScheduled = null
    }
    const start = async () => {
      cancelScheduled = null
      if (!eligible() || state.keys || state.attempted) return
      state.attempted = true
      try {
        const access = await navigator.requestMediaKeySystemAccess("com.widevine.alpha", WIDEVINE_AUDIO_CONFIGURATION)
        if (!eligible()) return
        // Retain even across effect cleanup; releasing the keys can stop the CDM process.
        state.keys = await access.createMediaKeys()
      } catch {
        // Playback keeps its normal DRM initialization if speculative startup fails.
      }
    }
    const schedule = () => {
      if (!eligible()) {
        cancel()
        return
      }
      if (state.keys || state.attempted || cancelScheduled) return
      if (typeof browserWindow.requestIdleCallback === "function" && typeof browserWindow.cancelIdleCallback === "function") {
        const id = browserWindow.requestIdleCallback(() => { void start() })
        cancelScheduled = () => browserWindow.cancelIdleCallback(id)
      } else {
        const id = browserWindow.setTimeout(() => { void start() }, 200)
        cancelScheduled = () => browserWindow.clearTimeout(id)
      }
    }
    music.addEventListener("authorizationStatusDidChange", schedule)
    schedule()
    return () => {
      disposed = true
      cancel()
      music.removeEventListener("authorizationStatusDidChange", schedule)
    }
  }
}

export const warmUpDrm = createDrmWarmup()
