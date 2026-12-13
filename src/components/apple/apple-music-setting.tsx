"use client"

import { SettingsList, SettingsRow } from "@/components/settings/settings-ui"
import { useT } from "@/lib/i18n/locale"
import { useAppleMusic } from "./apple-music-provider"

export function AppleMusicSetting() {
  const { status, authorized, connect, disconnect } = useAppleMusic()
  const t = useT().settings.appleMusic

  const note =
    status === "unavailable"
      ? t.unavailable
      : status === "error"
        ? t.error
        : authorized
          ? t.connectedNote
          : t.signedOutNote

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">{t.heading}</h2>
      {status === "ready" && (
        <SettingsList>
          {authorized ? (
            <SettingsRow label={t.disconnect} danger onClick={() => void disconnect()} />
          ) : (
            <SettingsRow label={t.connect} value="" onClick={() => void connect()} />
          )}
        </SettingsList>
      )}
      {status === "loading" && <div className="h-13 animate-pulse rounded-2xl bg-muted" aria-hidden />}
      <p className="px-1 text-xs leading-relaxed text-muted-foreground">{note}</p>
    </section>
  )
}
