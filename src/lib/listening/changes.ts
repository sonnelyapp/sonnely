import type { Recording } from "./storage"

type Change = "saved" | "failed" | Recording
const key = "sonnely:listening-change"
const listeners = new Set<(change: Change) => void>()
let channel: BroadcastChannel | undefined

function emit(change: Change) {
  listeners.forEach(listener => listener(change))
}

function onStorage(event: StorageEvent) {
  if (event.key === key && event.newValue) emit(JSON.parse(event.newValue).change)
}

export function subscribe(listener: (change: Change) => void) {
  if (!listeners.size) {
    try {
      channel = new BroadcastChannel(key)
      channel.onmessage = event => emit(event.data)
    } catch {
      window.addEventListener("storage", onStorage)
    }
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size) return
    channel?.close()
    channel = undefined
    window.removeEventListener("storage", onStorage)
  }
}

export function notify(change: Change) {
  emit(change)
  try {
    if (channel) channel.postMessage(change)
    else localStorage.setItem(key, JSON.stringify({ change, time: Date.now() }))
  } catch {
    // Storage notifications are optional. Writes always verify the generation in IndexedDB.
  }
}
