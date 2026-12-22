"use client"

import { useRef, useState, useSyncExternalStore } from "react"
import { LoaderCircle } from "lucide-react"

import { SettingsList } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { DESKTOP_DOWNLOADS, type DesktopOs } from "@/lib/downloads"
import { useT } from "@/lib/i18n/locale"

declare global {
  interface Window {
    /** 컴퓨터 앱이 페이지마다 넣어 줘요 (desktop/src-tauri/src/main.rs). version 은 0.4.1부터 */
    __SONNELY__?: { url?: string; platform?: string; version?: string }
    __TAURI_INTERNALS__?: { invoke: <T>(command: string, args?: Record<string, unknown>) => Promise<T> }
  }
}

const PLATFORM_NAMES: Record<string, string> = { win32: "Windows", darwin: "Mac", linux: "Linux" }

const noSubscribe = () => () => {}

/** "플랫폼|버전". 컴퓨터 앱이 아니면 "" (값이 바뀌지 않아서 구독할 게 없어요) */
function readApp(): string {
  const platform = document.documentElement.dataset.desktop
  if (!platform) return ""
  return `${platform}|${window.__SONNELY__?.version ?? ""}`
}

type UpdateState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "latest" }
  | { status: "available"; version: string }
  | { status: "installing" }
  | { status: "error"; message: "checkFailed" | UpdateFailureReason }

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

/**
 * 설정 맨 아래: 지금 쓰는 컴퓨터 앱 버전과 "업데이트 확인" 버튼. 컴퓨터 앱에서만 보여요.
 * 버튼은 앱 명령(check_update, install_update)을 불러요 (desktop/src-tauri/src/update.rs).
 * 0.4.0 이하 앱은 버전도, 그 명령도 없어서 버튼을 안 보여 줘요. Linux 앱(크롬 창)도 마찬가지예요.
 */
export function AppVersionSetting() {
  const app = useSyncExternalStore(noSubscribe, readApp, () => "")
  const [update, setUpdate] = useState<UpdateState>({ status: "idle" })
  const busyRef = useRef(false)
  const t = useT().settings.appVersion
  if (!app) return null
  const [platform, version] = app.split("|")
  const name = PLATFORM_NAMES[platform] ?? platform
  const invoke = typeof window !== "undefined" ? window.__TAURI_INTERNALS__?.invoke : undefined
  const canUpdate = Boolean(version && invoke)

  const check = async () => {
    if (!invoke || busyRef.current) return
    busyRef.current = true
    setUpdate({ status: "checking" })
    try {
      const next = await invoke<string | null>("check_update")
      setUpdate(next ? { status: "available", version: next } : { status: "latest" })
    } catch (error) {
      console.error(error)
      setUpdate({ status: "error", message: "checkFailed" })
    } finally {
      busyRef.current = false
    }
  }

  const install = async () => {
    if (!invoke || busyRef.current) return
    busyRef.current = true
    setUpdate({ status: "installing" })
    try {
      // 성공하면 앱이 꺼졌다가 새 버전으로 다시 켜져요
      await invoke("install_update")
    } catch (error) {
      console.error(error)
      setUpdate({ status: "error", message: classifyUpdateFailure(error, platform) })
    } finally {
      busyRef.current = false
    }
  }

  const busy = update.status === "checking" || update.status === "installing"

  return (
    <SettingsList>
      {/* 안내·오류 줄이 버전 줄과 한 칸으로 보이게 묶어요 (SettingsList 는 칸마다 줄을 그어요) */}
      <div>
        <div className="flex min-h-13 items-center gap-3 px-4 py-2 text-[15px]">
          <span className="min-w-0 flex-1">
            {t.app(name)}
            <span className="block text-sm text-muted-foreground tabular-nums">
              {/* 0.4.0 이하 앱은 버전을 알려 주지 않아요 */}
              {version ? t.version(version) : t.oldVersion}
              {update.status === "latest" && ` · ${t.latest}`}
              {update.status === "available" && ` · ${t.available(update.version)}`}
            </span>
          </span>
          {canUpdate &&
            (update.status === "available" || update.status === "installing" ? (
              <Button size="sm" className="rounded-full" disabled={busy} onClick={() => void install()}>
                {update.status === "installing" && <LoaderCircle className="animate-spin" />}
                {update.status === "installing" ? t.installing : t.update}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                disabled={busy}
                onClick={() => void check()}
              >
                {update.status === "checking" && <LoaderCircle className="animate-spin" />}
                {update.status === "checking" ? t.checking : t.check}
              </Button>
            ))}
        </div>
        {update.status === "installing" && (
          <p className="px-4 pb-3 text-xs text-muted-foreground">
            {t.installingNote}
          </p>
        )}
        {update.status === "error" && (
          <p role="alert" className="px-4 pb-3 text-xs text-destructive">
            {t[update.message]}
            {(update.message === "installFailedLocation" || update.message === "installFailedUnknown") && (
              // target="_blank" opens a new window, which the desktop app sends to the default browser.
              <a
                href={DESKTOP_DOWNLOADS[DOWNLOAD_OS[platform] ?? "windows"].href}
                target="_blank"
                rel="noreferrer"
                className="mt-1 block w-fit underline"
              >
                {t.downloadAgain}
              </a>
            )}
          </p>
        )}
      </div>
    </SettingsList>
  )
}
