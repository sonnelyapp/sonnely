"use client"

import { useRef, useState } from "react"

import { useT } from "@/lib/i18n/locale"
import { notify } from "@/lib/listening/changes"
import { changeRecording } from "@/lib/listening/storage"
import { useRecording } from "@/lib/listening/use-listening"

import { SettingsList, SettingsRow, SettingsSheet, SettingsSwitchRow } from "./settings-ui"

export function ListeningRecord() {
  const recording = useRecording()
  const { setting: t, unavailable } = useT().stats
  const dialog = useRef<HTMLDialogElement>(null)
  const [message, setMessage] = useState("")
  const busy = useRef(false)

  async function change(action: boolean | "clear") {
    if (busy.current) return
    busy.current = true
    dialog.current?.close()
    try {
      notify(await changeRecording(action))
      setMessage(action === "clear" ? t.cleared : "")
    } catch {
      setMessage(action === "clear" ? t.clearFailed : unavailable)
    } finally {
      busy.current = false
    }
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">{t.heading}</h2>
      {recording && (
        <>
          <SettingsList>
            <SettingsSwitchRow label={t.label} checked={recording.enabled} onChange={change} />
            <SettingsRow label={t.clear} danger aria-haspopup="dialog" onClick={() => dialog.current?.showModal()} />
          </SettingsList>
          <p className="px-1 text-xs leading-relaxed text-muted-foreground">
            {recording.enabled ? t.onNote : t.offNote}
          </p>
          <SettingsSheet ref={dialog} id="clear-listening" title={t.clearTitle}>
            <p className="px-3 pb-2 text-sm text-muted-foreground">{t.clearNote}</p>
            <SettingsRow label={t.cancel} onClick={() => dialog.current?.close()} />
            <SettingsRow label={t.clearConfirm} danger onClick={() => change("clear")} />
          </SettingsSheet>
        </>
      )}
      {(recording === null || message) && (
        <p role="status" className="px-1 text-xs text-muted-foreground">{recording === null ? unavailable : message}</p>
      )}
    </section>
  )
}
