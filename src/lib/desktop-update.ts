import { useSyncExternalStore } from "react"

import { DESKTOP_DOWNLOADS, type DesktopOs } from "@/lib/downloads"

declare global {
  interface Window {
    /** 컴퓨터 앱이 페이지마다 넣어 줘요 (desktop/src-tauri/src/main.rs). version 은 0.4.1부터 */
    __SONNELY__?: { url?: string; platform?: string; version?: string }
    __TAURI_INTERNALS__?: { invoke: <T>(command: string, args?: Record<string, unknown>) => Promise<T> }
  }
}

const noSubscribe = () => () => {}

/** "플랫폼|버전". 컴퓨터 앱이 아니면 "" (값이 바뀌지 않아서 구독할 게 없어요) */
function readApp(): string {
  const platform = document.documentElement.dataset.desktop
  if (!platform) return ""
  return `${platform}|${window.__SONNELY__?.version ?? ""}`
}

/** Platform and version of the desktop app, or null in a browser. Version is empty for 0.4.0 and older. */
export function useDesktopApp(): { platform: string; version: string } | null {
  const app = useSyncExternalStore(noSubscribe, readApp, () => "")
  if (!app) return null
  const [platform, version] = app.split("|")
  return { platform, version }
}

/** Installed apps update themselves from 0.4.1. The Linux app is a browser window and has nothing to update. */
export function canUpdateInApp(): boolean {
  return Boolean(window.__SONNELY__?.version && window.__TAURI_INTERNALS__?.invoke)
}

type UpdateState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "latest" }
  | { status: "available"; version: string }
  | { status: "installing" }
  | { status: "error"; message: "checkFailed" | UpdateFailureReason }

const IDLE: UpdateState = { status: "idle" }

// Settings and the update bubble show the same state, so an install started in one is visible in the other.
let state: UpdateState = IDLE
let running = false
const listeners = new Set<() => void>()

function setState(next: UpdateState) {
  state = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useUpdateState(): UpdateState {
  return useSyncExternalStore(subscribe, () => state, () => IDLE)
}

/**
 * Asks the app for a newer version (check_update in desktop/src-tauri/src/update.rs).
 * A quiet check only speaks up when there is one. Returns false when the check did not get an answer.
 */
export async function checkForUpdate({ quiet = false } = {}): Promise<boolean> {
  const invoke = window.__TAURI_INTERNALS__?.invoke
  if (!invoke) return false
  if (running) return true
  running = true
  if (!quiet) setState({ status: "checking" })
  try {
    const version = await invoke<string | null>("check_update")
    if (version) setState({ status: "available", version })
    else if (!quiet) setState({ status: "latest" })
    return true
  } catch (error) {
    console.error(error)
    if (!quiet) setState({ status: "error", message: "checkFailed" })
    return false
  } finally {
    running = false
  }
}

/** Installs the new version. On success the app closes and opens again, so this only returns after a failure. */
export async function installUpdate() {
  const invoke = window.__TAURI_INTERNALS__?.invoke
  if (!invoke || running) return
  running = true
  setState({ status: "installing" })
  try {
    await invoke("install_update")
  } catch (error) {
    console.error(error)
    setState({ status: "error", message: classifyUpdateFailure(error, window.__SONNELY__?.platform ?? "") })
  } finally {
    running = false
  }
}

export type UpdateFailureReason = "installFailedNetwork" | "installFailedLocation" | "installFailedUnknown"

const NETWORK_ERRORS = [
  "error sending request",
  "download request failed",
  "timed out",
  "error decoding response body",
  "request or response body error",
  "error following redirect",
]

const LOCATION_ERRORS = [
  "read-only file system",
  "temp directory is not on the same mount point as the app",
  "permission denied",
  "operation not permitted",
  "failed to move the new app into place",
  "authentication failed or was cancelled",
]

// The number must end there so "os error 1" does not match "os error 13" or "os error 110".
const LOCATION_OS_ERRORS = /\bos error (?:1|13|18|30)(?!\d)/

/** Sorts an install_update failure into a download problem, a Mac install location problem, or anything else. */
export function classifyUpdateFailure(error: unknown, platform: string): UpdateFailureReason {
  const message = String(error).toLowerCase()
  if (NETWORK_ERRORS.some((text) => message.includes(text))) return "installFailedNetwork"
  if (
    platform === "darwin" &&
    (LOCATION_ERRORS.some((text) => message.includes(text)) || LOCATION_OS_ERRORS.test(message))
  ) {
    return "installFailedLocation"
  }
  return "installFailedUnknown"
}

const DOWNLOAD_OS: Record<string, DesktopOs> = { win32: "windows", darwin: "mac", linux: "linux" }

export const downloadHref = (platform: string) => DESKTOP_DOWNLOADS[DOWNLOAD_OS[platform] ?? "windows"].href
