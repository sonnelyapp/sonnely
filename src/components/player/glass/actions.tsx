"use client"

import { TrackMenu } from "@/components/track/track-menu"
import { formatClockTime } from "@/lib/format"
import { useLocale, useT } from "@/lib/i18n/locale"
import { GlassPopover, ModeList, PlayerSettings, useFullscreen } from "../now-playing-menu"
import { type NowPlayingMode, setNowPlayingMode } from "../now-playing-mode"
import { QueueList } from "../now-playing-parts"
import { usePlayer } from "../player-context"
import { sleepTimerAt, sleepTimerOn } from "../sleep-timer"
import { GlassButton } from "./glass-button"
import styles from "./glass.module.css"
import { glowOn } from "./glow-settings"
import { keepAwake, useKeepAwakeSupported } from "./keep-awake"
import { useNowPlaying } from "./now-playing-context"

/** Where the lyrics button goes back to */
let beforeWords: NowPlayingMode = "cover"

/** The second row: mode, lyrics, up next, settings, edge light, sleep timer, song menu */
export function Actions() {
  const { mode, lyrics } = useNowPlaying()
  const t = useT().nowPlaying

  const toggleWords = () => {
    if (mode === "words") return setNowPlayingMode(beforeWords)
    beforeWords = mode
    setNowPlayingMode("words")
  }

  return (
    <div className={styles.row}>
      <GlassPopover label={t.view} className="w-56" trigger={<GlassButton icon="squares-four" label={t.view} />}>
        <ModeList mode={mode} />
      </GlassPopover>
      <GlassButton icon="chat-centered-text" label={t.modes.words.label} on={mode === "words"} onClick={toggleWords} />
      <GlassPopover
        label={t.upNext}
        className="max-h-[min(26rem,60vh)] w-80 overflow-y-auto p-3"
        trigger={<GlassButton icon="queue" label={t.upNext} />}
      >
        <p className="px-1 pb-2 text-sm font-bold">{t.upNext}</p>
        <QueueList />
      </GlassPopover>
      <GlassPopover label={t.settings} className="w-72" trigger={<GlassButton label={t.settings}>{t.settings}</GlassButton>}>
        <PlayerSettings lyrics={lyrics} />
      </GlassPopover>
      <GlowButton />
      <SleepButton />
      <SongMenu />
    </div>
  )
}

function SongMenu() {
  const { current, station } = usePlayer()
  const t = useT().track
  if (!current || station?.isLive) return null
  return <TrackMenu track={current} trigger={<GlassButton icon="dots-three" label={t.more(current.title)} />} />
}

function GlowButton() {
  const on = glowOn.useValue()
  return <GlassButton icon="lightbulb" label={useT().nowPlaying.glow.label} on={on} onClick={() => glowOn.set(!on)} />
}

function SleepButton() {
  const on = sleepTimerOn.useValue()
  const at = sleepTimerAt.useValue()
  const time = formatClockTime(at, useLocale())
  return (
    <GlassButton icon="moon" label={useT().nowPlaying.sleepAt(time)} on={on} onClick={() => sleepTimerOn.set(!on)} />
  )
}

export function KeepAwakeButton() {
  const on = keepAwake.useValue()
  const label = useT().nowPlaying.keepAwake
  if (!useKeepAwakeSupported()) return null
  return <GlassButton icon="coffee" label={label} on={on} onClick={() => keepAwake.set(!on)} />
}

export function FullscreenButton() {
  const { supported, active, toggle } = useFullscreen()
  const t = useT().nowPlaying
  if (!supported) return null
  return (
    <GlassButton
      icon={active ? "arrows-in-simple" : "arrows-out-simple"}
      label={active ? t.exitFullscreen : t.fullscreen}
      onClick={toggle}
    />
  )
}
