"use client"

import { useEffect, useState } from "react"

import { SettingsList, SettingsSwitchRow } from "@/components/settings/settings-ui"

function invokeDesktop<T>(command: string, args?: Record<string, unknown>): Promise<T> | null {
  const invoke = window.__TAURI_INTERNALS__?.invoke
  if (!invoke) return null
  return invoke<T>(command, args)
}

/**
 * 설정 > 컴퓨터 앱: 창을 닫을 때 트레이로 숨길지.
 * 기본은 끔(창을 닫으면 앱도 끝나요). Tauri 앱에서만 보여요 (Linux 크롬 앱·브라우저는 숨김).
 */
export function CloseToTraySetting() {
  const [enabled, setEnabled] = useState<boolean | null>(null)

  useEffect(() => {
    // 컴퓨터 앱이 아니면 아예 안 불러요. 0.4.1 이하 앱에는 명령이 없어서 스위치도 안 보여요
    if (!document.documentElement.dataset.desktop) return
    const result = invokeDesktop<boolean>("get_close_to_tray")
    if (!result) return
    void result.then(setEnabled).catch((error) => {
      console.error(error)
    })
  }, [])

  // 아직 모르거나 앱이 아니면 안 그려요 (null = 숨김, false/true = 스위치)
  if (enabled === null) return null

  const onChange = (next: boolean) => {
    setEnabled(next)
    const result = invokeDesktop("set_close_to_tray", { enabled: next })
    if (!result) return
    void result.catch((error) => {
      console.error(error)
      // 저장 실패면 화면만 되돌리고, 앱 쪽 값은 그대로예요
      setEnabled(!next)
    })
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">컴퓨터 앱</h2>
      <SettingsList>
        <SettingsSwitchRow label="창을 닫을 때 트레이로 숨기기" checked={enabled} onChange={onChange} />
      </SettingsList>
      <p className="px-1 text-xs leading-relaxed text-muted-foreground">
        {enabled
          ? "창을 닫아도 음악이 계속 나와요. 완전히 끄려면 트레이 메뉴에서 Sonnely 끄기를 눌러 주세요."
          : "켜 두면 창을 닫아도 트레이에 남아 음악이 계속 나와요. 지금은 창을 닫으면 Sonnely가 완전히 꺼져요."}
      </p>
    </section>
  )
}
