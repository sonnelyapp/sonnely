"use client"

import { useEffect, useRef } from "react"

import { SettingsList, SettingsSwitchRow } from "@/components/settings/settings-ui"
import { formatClockTime } from "@/lib/format"
import { useLocale, useT } from "@/lib/i18n/locale"
import { storedSetting } from "@/lib/stored-setting"
import { usePlayer } from "./player-provider"

/** 잠자기 타이머 켜기/끄기 (기기에 저장, 기본은 꺼짐) */
const enabledSetting = storedSetting<boolean>("sonnely:sleep-timer", false, (raw) =>
  raw === "true" ? true : raw === "false" ? false : undefined
)

/** 멈출 시각 "HH:MM" (24시간). 기본은 새벽 2시 */
const DEFAULT_AT = "02:00"
const atSetting = storedSetting<string>("sonnely:sleep-at", DEFAULT_AT, (raw) =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(raw) ? raw : undefined
)

/** 컴퓨터가 잠들었다가 이만큼 넘게 지나서 깨어나면, 그때 틀고 있는 곡은 멈추지 않고 다음 날로 넘겨요 */
const LATE_LIMIT_MS = 30 * 60 * 1000
/** 정한 시각이 멀면 1분마다만 다시 재요 (컴퓨터 시계가 바뀌거나 잠들었다 깨는 경우) */
const MAX_WAIT_MS = 60 * 1000

/** from 다음에 오는 at 시각 (오늘 지났으면 내일) */
function nextTime(at: string, from: number): number {
  const [h, m] = at.split(":").map(Number)
  const d = new Date(from)
  d.setHours(h, m, 0, 0)
  if (d.getTime() <= from) d.setDate(d.getDate() + 1)
  return d.getTime()
}

/**
 * 켜 두면 매일 정한 시각에 재생을 멈춰요. 화면에는 아무것도 안 그려요 (layout에 한 번 넣어요).
 * 브라우저 타이머는 백그라운드 탭에서 느려질 수 있어서, 남은 시간이 길면 1분마다 다시 재요.
 */
export function SleepTimer() {
  const enabled = enabledSetting.useValue()
  const at = atSetting.useValue()
  const player = usePlayer()
  const locale = useLocale()
  const t = useT().settings.sleepTimer
  // 타이머 안에서 최신 재생 상태·말을 보려고 들고 있어요
  const latest = useRef({ player, locale, t })
  useEffect(() => {
    latest.current = { player, locale, t }
  })

  useEffect(() => {
    if (!enabled) return
    let target = nextTime(at, Date.now())
    let timer: number | undefined

    const tick = () => {
      const now = Date.now()
      if (now >= target) {
        const { player: p, locale: l, t: tt } = latest.current
        // The play button ignores presses while a song is loading, so wait until loading ends
        if (now - target < LATE_LIMIT_MS && p.loading && p.current) {
          timer = window.setTimeout(tick, 1000)
          return
        }
        if (now - target < LATE_LIMIT_MS && p.isPlaying) {
          p.toggle()
          p.notify(tt.stopped(formatClockTime(at, l)))
        }
        target = nextTime(at, now)
      }
      timer = window.setTimeout(tick, Math.min(target - Date.now(), MAX_WAIT_MS))
    }
    tick()
    return () => window.clearTimeout(timer)
  }, [enabled, at])

  return null
}

/** 설정 > 잠자기 타이머: 켜기 스위치와 멈출 시각 */
export function SleepTimerSetting() {
  const enabled = enabledSetting.useValue()
  const at = atSetting.useValue()
  const locale = useLocale()
  const t = useT().settings.sleepTimer

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">{t.heading}</h2>
      <SettingsList>
        <SettingsSwitchRow label={t.label} checked={enabled} onChange={enabledSetting.set} />
        {enabled && (
          <label className="flex min-h-13 w-full items-center px-4 text-[15px]">
            {t.stopAt}
            <input
              type="time"
              aria-label={t.stopAt}
              required
              value={at}
              onChange={(e) => {
                if (e.target.value) atSetting.set(e.target.value)
              }}
              className="ml-auto rounded-md bg-muted px-2 py-1 text-sm tabular-nums [color-scheme:light] dark:[color-scheme:dark]"
            />
          </label>
        )}
      </SettingsList>
      <p className="px-1 text-xs leading-relaxed text-muted-foreground">
        {enabled ? t.onNote(formatClockTime(at, locale)) : t.offNote}
      </p>
    </section>
  )
}
