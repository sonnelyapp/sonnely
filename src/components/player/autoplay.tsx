"use client"

import { SettingsList, SettingsSwitchRow } from "@/components/settings/settings-ui"
import { useT } from "@/lib/i18n/locale"
import { storedSetting } from "@/lib/stored-setting"

/** 자동 재생: 재생 목록 마지막 곡이 되면 비슷한 곡을 이어 붙여요 (기기에 저장, 기본은 켜짐) */
export const autoplaySetting = storedSetting<boolean>("sonnely:autoplay", true, (raw) =>
  raw === "true" ? true : raw === "false" ? false : undefined
)

/** 설정 > 자동 재생 */
export function AutoplaySetting() {
  const enabled = autoplaySetting.useValue()
  const t = useT().settings.autoplay

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">{t.heading}</h2>
      <SettingsList>
        <SettingsSwitchRow label={t.label} checked={enabled} onChange={autoplaySetting.set} />
      </SettingsList>
      <p className="px-1 text-xs leading-relaxed text-muted-foreground">
        {enabled ? t.onNote : t.offNote}
      </p>
    </section>
  )
}
