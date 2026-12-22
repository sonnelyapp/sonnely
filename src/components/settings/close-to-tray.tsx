"use client"

import { useEffect, useRef, useState } from "react"

import { SettingsList, SettingsSwitchRow } from "@/components/settings/settings-ui"
import { useT } from "@/lib/i18n/locale"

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
  const t = useT().settings.closeToTray
  const queue = useRef<Promise<void>>(Promise.resolve())
  const latestRequest = useRef(0)
  const confirmed = useRef(false)

  useEffect(() => {
    // 컴퓨터 앱이 아니면 아예 안 불러요. 0.4.1 이하 앱에는 명령이 없어서 스위치도 안 보여요
    if (!document.documentElement.dataset.desktop) return
    const result = invokeDesktop<boolean>("get_close_to_tray")
    if (!result) return
    void result
      .then((value) => {
        confirmed.current = value
        setEnabled(value)
      })
      .catch((error) => {
        console.error(error)
      })
  }, [])

  // 아직 모르거나 앱이 아니면 안 그려요 (null = 숨김, false/true = 스위치)
  if (enabled === null) return null

  const onChange = (next: boolean) => {
    setEnabled(next)
    const request = ++latestRequest.current
    // Send changes one at a time so a slower earlier save cannot finish last and overwrite a newer choice.
    queue.current = queue.current.then(async () => {
      const result = invokeDesktop("set_close_to_tray", { enabled: next })
      if (!result) return
      try {
        await result
        confirmed.current = next
      } catch (error) {
        console.error(error)
        if (request !== latestRequest.current) return
        // Show the value the app actually uses after a failed save.
        const actual = await invokeDesktop<boolean>("get_close_to_tray")?.catch(() => null)
        if (request !== latestRequest.current) return
        setEnabled(typeof actual === "boolean" ? actual : confirmed.current)
      }
    })
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">{t.heading}</h2>
      <SettingsList>
        <SettingsSwitchRow label={t.label} checked={enabled} onChange={onChange} />
      </SettingsList>
      <p className="px-1 text-xs leading-relaxed text-muted-foreground">
        {enabled ? t.onNote : t.offNote}
      </p>
    </section>
  )
}
