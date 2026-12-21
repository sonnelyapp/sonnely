"use client"

import { useContext, useEffect, useState } from "react"
import { Music } from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { usePlayer } from "@/components/player/player-provider"
import { DiscordPresenceContext, readDiscordPresence } from "@/components/player/use-discord-presence"
import { SettingsList, SettingsSwitchRow } from "@/components/settings/settings-ui"
import { formatDuration } from "@/lib/format"
import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"

function Progress({ position, duration }: { position: number; duration: number }) {
  const elapsed = Number.isFinite(position) ? Math.min(duration, Math.max(0, position)) : 0
  return (
    <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
      <span>{formatDuration(elapsed).padStart(5, "0")}</span>
      <div className="h-[3px] flex-1 rounded-full bg-foreground/15">
        <div className="h-full rounded-full bg-foreground" style={{ width: `${(elapsed / duration) * 100}%` }} />
      </div>
      <span>{formatDuration(duration).padStart(5, "0")}</span>
    </div>
  )
}

export function DiscordPresenceSetting() {
  const t = useT().settings.discordPresence
  const { current, isPlaying, position, duration, station } = usePlayer()
  const { status, setStatus } = useContext(DiscordPresenceContext) ?? {}
  const polling = status?.enabled && !status.saving
  const playing = Boolean(current && isPlaying)
  const [checkedPlayback, setCheckedPlayback] = useState(false)

  // Discord only connects with an active song. Give it one poll after enabling or resuming.
  if (checkedPlayback && (!polling || !playing)) setCheckedPlayback(false)

  useEffect(() => {
    if (!polling || !setStatus) return
    let cancelled = false
    let timer: number
    const poll = async () => {
      const actual = await readDiscordPresence().catch(() => null)
      if (cancelled) return
      if (actual) {
        setStatus((previous) => {
          if (!previous?.enabled || previous.saving) return previous
          return actual.enabled && previous.connected === actual.connected ? previous : actual
        })
        if (playing) setCheckedPlayback(true)
      }
      timer = window.setTimeout(poll, 3000)
    }
    timer = window.setTimeout(poll, 3000)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [polling, playing, setStatus])

  if (!status || !setStatus) return null
  const { enabled, connected } = status
  const missing = playing && checkedPlayback && !connected
  const track = playing && !missing ? current : null
  const note = !enabled ? t.offNote : !playing ? t.idleNote : missing ? t.missingNote : t.playingNote

  const onChange = async (next: boolean) => {
    const desktop = window.__TAURI_INTERNALS__
    if (!desktop || status.saving) return
    setStatus({ ...status, enabled: next, saving: true })
    try {
      await desktop.invoke("set_discord_presence", { enabled: next })
      setStatus({ enabled: next, connected: false })
    } catch {
      // Disabling takes effect even if saving the preference to disk fails.
      const actual = await readDiscordPresence().catch(() => null)
      setStatus(actual ?? { enabled: false, connected: false })
    }
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">{t.heading}</h2>
      <SettingsList>
        <div
          className={cn(
            "motion-reduce:[&_button_span]:transition-none",
            !enabled && "dark:[&_button>span>span]:bg-foreground"
          )}
        >
          <SettingsSwitchRow label={t.label} checked={enabled} onChange={onChange} />
          <div
            aria-hidden={!enabled}
            className={cn(
              "grid motion-safe:transition-[grid-template-rows] motion-safe:duration-[260ms]",
              "motion-safe:ease-[cubic-bezier(.2,.8,.2,1)]",
              enabled ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="flex items-center gap-3.5 border-t px-4 pt-3.5 pb-4 dark:border-white/8">
                {track ? (
                  <CoverArt src={track.coverUrl} hue={track.coverHue} className="size-16 rounded-[10px]" />
                ) : (
                  <div className="grid size-16 shrink-0 place-items-center rounded-[10px] bg-foreground/15">
                    <Music className="size-[26px] text-muted-foreground" strokeWidth={1.7} aria-hidden />
                  </div>
                )}
                <div className="min-w-0 flex-1 leading-[normal]">
                  <div className={cn("text-[15px] font-bold tracking-[-.01em]", track && "truncate")}>
                    {track ? track.title : missing ? t.missingTitle : t.idleTitle}
                  </div>
                  <div className={cn("mt-px text-[13px] text-muted-foreground", track && "truncate")}>
                    {track ? track.artistName : missing ? t.missingSubtitle : t.idleSubtitle}
                  </div>
                  {track && !station?.isLive && Number.isFinite(duration) && duration > 0 && (
                    <Progress position={position} duration={duration} />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </SettingsList>
      <p className="px-1 text-xs leading-[1.6] text-muted-foreground">{note}</p>
    </section>
  )
}
