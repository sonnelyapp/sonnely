"use client"

import { SettingsList, SettingsSwitchRow } from "@/components/settings/settings-ui"
import { storedSetting } from "@/lib/stored-setting"

/** 자동 재생: 재생 목록 마지막 곡이 되면 비슷한 곡을 이어 붙여요 (기기에 저장, 기본은 켜짐) */
export const autoplaySetting = storedSetting<boolean>("sonnely:autoplay", true, (raw) =>
  raw === "true" ? true : raw === "false" ? false : undefined
)

/** 설정 > 자동 재생 */
export function AutoplaySetting() {
  const enabled = autoplaySetting.useValue()

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">자동 재생</h2>
      <SettingsList>
        <SettingsSwitchRow label="비슷한 곡 이어 틀기" checked={enabled} onChange={autoplaySetting.set} />
      </SettingsList>
      <p className="px-1 text-xs leading-relaxed text-muted-foreground">
        {enabled
          ? "다음 곡이 다 떨어지면 마지막 곡과 비슷한 곡을 골라 이어서 틀어요. 반복을 켜 두면 이어 틀지 않아요."
          : "켜 두면 다음 곡이 다 떨어졌을 때 비슷한 곡을 골라 이어서 틀어요."}
      </p>
    </section>
  )
}
