"use client"

import { SettingsList, SettingsRow } from "@/components/settings/settings-ui"
import { useAppleMusic } from "./apple-music-provider"

/** 설정: Apple Music 연결 / 연결 해제 */
export function AppleMusicSetting() {
  const { status, authorized, connect, disconnect } = useAppleMusic()

  const note =
    status === "unavailable"
      ? "Apple Music 연결을 준비 중이에요."
      : status === "error"
        ? "Apple Music을 불러오지 못했어요. 새로고침해 주세요."
        : authorized
          ? "연결을 해제하면 이 기기에서 내 보관함이 사라지고, 곡은 30초 미리듣기만 돼요."
          : "Apple Music 구독 중인 Apple ID로 연결하면 곡을 끝까지 듣고 내 보관함을 볼 수 있어요."

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">Apple Music</h2>
      {status === "ready" && (
        <SettingsList>
          {authorized ? (
            <SettingsRow label="연결 해제" danger onClick={() => void disconnect()} />
          ) : (
            <SettingsRow label="Apple Music 연결" value="" onClick={() => void connect()} />
          )}
        </SettingsList>
      )}
      {status === "loading" && <div className="h-13 animate-pulse rounded-2xl bg-muted" aria-hidden />}
      <p className="px-1 text-xs leading-relaxed text-muted-foreground">{note}</p>
    </section>
  )
}
