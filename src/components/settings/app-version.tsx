"use client"

import { useState, useSyncExternalStore } from "react"
import { LoaderCircle } from "lucide-react"

import { SettingsList } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"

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
  | { status: "error"; message: string }

/**
 * 설정 맨 아래: 지금 쓰는 컴퓨터 앱 버전과 "업데이트 확인" 버튼. 컴퓨터 앱에서만 보여요.
 * 버튼은 앱 명령(check_update, install_update)을 불러요 (desktop/src-tauri/src/update.rs).
 * 0.4.0 이하 앱은 버전도, 그 명령도 없어서 버튼을 안 보여 줘요. Linux 앱(크롬 창)도 마찬가지예요.
 */
export function AppVersionSetting() {
  const app = useSyncExternalStore(noSubscribe, readApp, () => "")
  const [update, setUpdate] = useState<UpdateState>({ status: "idle" })
  if (!app) return null
  const [platform, version] = app.split("|")
  const name = PLATFORM_NAMES[platform] ?? platform
  const invoke = typeof window !== "undefined" ? window.__TAURI_INTERNALS__?.invoke : undefined
  const canUpdate = Boolean(version && invoke)

  const check = async () => {
    if (!invoke) return
    setUpdate({ status: "checking" })
    try {
      const next = await invoke<string | null>("check_update")
      setUpdate(next ? { status: "available", version: next } : { status: "latest" })
    } catch (error) {
      console.error(error)
      setUpdate({ status: "error", message: "업데이트를 확인하지 못했어요. 인터넷 연결을 확인해 주세요." })
    }
  }

  const install = async () => {
    if (!invoke) return
    setUpdate({ status: "installing" })
    try {
      // 성공하면 앱이 꺼졌다가 새 버전으로 다시 켜져요
      await invoke("install_update")
    } catch (error) {
      console.error(error)
      setUpdate({ status: "error", message: "업데이트를 설치하지 못했어요. 잠시 후 다시 해 주세요." })
    }
  }

  const busy = update.status === "checking" || update.status === "installing"

  return (
    <SettingsList>
      {/* 안내·오류 줄이 버전 줄과 한 칸으로 보이게 묶어요 (SettingsList 는 칸마다 줄을 그어요) */}
      <div>
        <div className="flex min-h-13 items-center gap-3 px-4 py-2 text-[15px]">
          <span className="min-w-0 flex-1">
            Sonnely {name} 앱
            <span className="block text-sm text-muted-foreground tabular-nums">
              {/* 0.4.0 이하 앱은 버전을 알려 주지 않아요 */}
              {version ? `버전 ${version}` : "버전 0.4.0 이하"}
              {update.status === "latest" && " · 최신 버전이에요"}
              {update.status === "available" && ` · 새 버전 ${update.version}`}
            </span>
          </span>
          {canUpdate &&
            (update.status === "available" || update.status === "installing" ? (
              <Button size="sm" className="rounded-full" disabled={busy} onClick={() => void install()}>
                {update.status === "installing" && <LoaderCircle className="animate-spin" />}
                {update.status === "installing" ? "설치하는 중" : "업데이트"}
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
                {update.status === "checking" ? "확인하는 중" : "업데이트 확인"}
              </Button>
            ))}
        </div>
        {update.status === "installing" && (
          <p className="px-4 pb-3 text-xs text-muted-foreground">
            새 버전을 받는 중이에요. 다 받으면 Sonnely가 잠깐 꺼졌다가 새 버전으로 다시 켜져요.
          </p>
        )}
        {update.status === "error" && (
          <p role="alert" className="px-4 pb-3 text-xs text-destructive">
            {update.message}
          </p>
        )}
      </div>
    </SettingsList>
  )
}
