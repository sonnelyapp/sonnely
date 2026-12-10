"use client"

import { useSyncExternalStore } from "react"

import { SettingsList } from "@/components/settings/settings-ui"

declare global {
  interface Window {
    /** 컴퓨터 앱이 페이지마다 넣어 줘요 (desktop/src-tauri/src/main.rs). version 은 0.4.1부터 */
    __SONNELY__?: { url?: string; platform?: string; version?: string }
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

/** 설정 맨 아래: 지금 쓰는 컴퓨터 앱 버전. 컴퓨터 앱에서만 보여요 */
export function AppVersionSetting() {
  const app = useSyncExternalStore(noSubscribe, readApp, () => "")
  if (!app) return null
  const [platform, version] = app.split("|")
  const name = PLATFORM_NAMES[platform] ?? platform

  return (
    <SettingsList>
      <div className="flex min-h-13 items-center px-4 text-[15px]">
        Sonnely {name} 앱
        <span className="ml-auto text-sm text-muted-foreground tabular-nums">
          {/* 0.4.0 이하 앱은 버전을 알려 주지 않아요 */}
          {version ? `버전 ${version}` : "버전 0.4.0 이하"}
        </span>
      </div>
    </SettingsList>
  )
}
