"use client"

import { useState } from "react"
import { Popover } from "@base-ui/react/popover"
import { ChevronLeft, Minus, Plus } from "lucide-react"

import { TrackMenu } from "@/components/track/track-menu"
import { useT } from "@/lib/i18n/locale"
import type { Lyrics } from "@/lib/lyrics/format"
import { cn } from "@/lib/utils"
import { setLyricReadingsEnabled, useLyricReadings } from "../lyric-readings"
import { LYRICS_DELAY_STEP, nudgeLyricsDelay, setLyricsDelay, useLyricsDelay } from "../lyrics-delay"
import { setMotionArtworkEnabled, useMotionArtworkEnabled } from "../motion-artwork"
import { isBlackMode, NOW_PLAYING_MODES, type NowPlayingMode, setNowPlayingMode } from "../now-playing-mode"
import { QueueList } from "../now-playing-parts"
import { usePlayer } from "../player-context"
import { sleepTimerAt, sleepTimerOn } from "../sleep-timer"
import { setSnowfallEnabled, useSnowAvailable, useSnowfallEnabled } from "../snowfall"
import { ColorWheel } from "./color-wheel"
import { GlassButton } from "./glass-button"
import {
  GLOW_MOTIONS,
  GLOW_SHADES,
  glowBrightness,
  glowColors,
  glowMotion,
  glowOn,
  glowOwnColors,
  glowShades,
  glowThickness,
} from "./glow-settings"
import { keepAwake, useKeepAwakeSupported } from "./keep-awake"
import { Choice, Group, NOW_PLAYING_MENU_ATTR, Range, Slider, Toggle } from "./panel-controls"
import styles from "./panel.module.css"

const WITH_LYRICS = new Set<NowPlayingMode>(["classic", "immersive", "lyrics"])

type Props = {
  mode: NowPlayingMode
  lyrics: Lyrics | null | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** The one place for everything except playback: view, edge light, lyrics, screen, queue and song menu */
export function Panel({ mode, lyrics, open, onOpenChange }: Props) {
  const t = useT().nowPlaying
  const [showQueue, setShowQueue] = useState(false)
  const black = isBlackMode(mode)

  return (
    <Popover.Root
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(opened) => !opened && setShowQueue(false)}
    >
      <Popover.Trigger render={<GlassButton label={t.settings}>{t.settings}</GlassButton>} />
      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="end"
          sideOffset={10}
          collisionPadding={16}
          collisionAvoidance={{ side: "none", fallbackAxisSide: "none" }}
          className="z-[70]"
        >
          <Popover.Popup
            {...{ [NOW_PLAYING_MENU_ATTR]: "" }}
            aria-label={t.panelTitle}
            className={cn("np-dark", styles.panel)}
          >
            {showQueue ? (
              <>
                <button type="button" className={styles.title} onClick={() => setShowQueue(false)}>
                  <ChevronLeft aria-hidden />
                  {t.upNext}
                </button>
                <div className={cn(styles.body, styles.queue)}>
                  <QueueList />
                </div>
              </>
            ) : (
              <>
                <p className={styles.title}>{t.panelTitle}</p>
                <div className={styles.body}>
                  <Group>
                    <Choice
                      label={t.view}
                      value={mode}
                      options={NOW_PLAYING_MODES.map(({ id }) => ({ value: id, label: t.modes[id].label }))}
                      onChange={setNowPlayingMode}
                    />
                  </Group>
                  <GlowSettings />
                  {/* Settings that do nothing in the current mode are left out */}
                  <Group>
                    {lyrics?.synced && (black || WITH_LYRICS.has(mode)) && <DelayStepper />}
                    {WITH_LYRICS.has(mode) && <ReadingsToggle lyrics={lyrics} />}
                    {!black && mode !== "clock" && <MotionArtworkToggle />}
                    {!black && mode !== "cover" && <SnowfallToggle />}
                  </Group>
                  <Group>
                    <KeepAwakeToggle />
                    <SleepSettings />
                  </Group>
                  <div className={styles.pills}>
                    <button type="button" className={styles.pill} onClick={() => setShowQueue(true)}>
                      {t.upNext}
                    </button>
                    <SongMenu />
                  </div>
                </div>
              </>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

function GlowSettings() {
  const t = useT().nowPlaying.glow
  const on = glowOn.useValue()
  const shades = glowShades.useValue()
  const motion = glowMotion.useValue()
  const thickness = glowThickness.useValue()
  const brightness = glowBrightness.useValue()
  const own = glowOwnColors.useValue()
  return (
    <Group>
      <Toggle label={t.label} on={on} onChange={glowOn.set} />
      {on && (
        <>
          <Choice
            label={t.shades}
            value={shades}
            options={GLOW_SHADES.map((value) => ({ value, label: t.shadeCount[value] }))}
            onChange={glowShades.set}
          />
          <Choice
            label={t.motion}
            value={motion}
            options={GLOW_MOTIONS.map((value) => ({ value, label: t.motions[value] }))}
            onChange={glowMotion.set}
          />
          <Slider label={t.thickness} value={thickness} onChange={glowThickness.set} />
          <Slider label={t.brightness} value={brightness} onChange={glowBrightness.set} />
          <Toggle label={t.ownColors} on={own} onChange={glowOwnColors.set} />
          {own && (
            <div className={styles.colors}>
              {glowColors.slice(0, Number(shades)).map((setting, i) => (
                <ColorPick key={i} label={t.colorNames[i]} setting={setting} />
              ))}
            </div>
          )}
        </>
      )}
    </Group>
  )
}

function ColorPick({ label, setting }: { label: string; setting: (typeof glowColors)[number] }) {
  const color = setting.useValue()
  const t = useT().nowPlaying.glow
  return (
    <div className={styles.color}>
      <p>
        {label} <span>{Math.round(color.v * 100)}%</span>
      </p>
      <ColorWheel label={label} color={color} onChange={setting.set} />
      <Range label={t.colorBrightness(label)} value={color.v} onChange={(v) => setting.set({ ...color, v })} />
    </div>
  )
}

/** Moves the lyrics by 0.1 seconds when they run ahead of the sound or behind it */
function DelayStepper() {
  const delay = useLyricsDelay()
  const t = useT().nowPlaying
  return (
    <div role="group" aria-label={t.lyricsSync} className={styles.row}>
      <span>{t.lyricsSync}</span>
      <div className={styles.stepper}>
        <button
          type="button"
          onClick={() => nudgeLyricsDelay(-LYRICS_DELAY_STEP)}
          aria-label={t.lyricsFaster}
          title={t.lyricsLater}
        >
          <Minus />
        </button>
        <button type="button" onClick={() => setLyricsDelay(0)} title={t.resetDelay} aria-live="polite">
          {t.delayValue(delay)}
        </button>
        <button
          type="button"
          onClick={() => nudgeLyricsDelay(LYRICS_DELAY_STEP)}
          aria-label={t.lyricsSlower}
          title={t.lyricsSooner}
        >
          <Plus />
        </button>
      </div>
    </div>
  )
}

function ReadingsToggle({ lyrics }: { lyrics: Lyrics | null | undefined }) {
  const { available, enabled, status } = useLyricReadings(lyrics)
  const t = useT().nowPlaying
  if (!available) return null
  const note = enabled && status === "loading" ? t.readingsLoading : enabled && status === "error" ? t.readingsFailed : null
  return <Toggle label={t.showReadings} note={note} on={enabled} onChange={setLyricReadingsEnabled} />
}

function MotionArtworkToggle() {
  const on = useMotionArtworkEnabled()
  const t = useT().nowPlaying
  return <Toggle label={t.animatedArtwork} title={t.animatedArtworkHint} on={on} onChange={setMotionArtworkEnabled} />
}

function SnowfallToggle() {
  const on = useSnowfallEnabled()
  const t = useT().nowPlaying
  if (!useSnowAvailable()) return null
  return <Toggle label={t.snowfall} title={t.snowfallHint} on={on} onChange={setSnowfallEnabled} />
}

function KeepAwakeToggle() {
  const on = keepAwake.useValue()
  const t = useT().nowPlaying
  if (!useKeepAwakeSupported()) return null
  return <Toggle label={t.keepAwake} note={t.keepAwakeNote} on={on} onChange={keepAwake.set} />
}

function SleepSettings() {
  const on = sleepTimerOn.useValue()
  const at = sleepTimerAt.useValue()
  const t = useT().settings.sleepTimer
  return (
    <>
      <Toggle label={t.label} on={on} onChange={sleepTimerOn.set} />
      {on && (
        <label className={styles.row}>
          <span>{t.stopAt}</span>
          <input
            type="time"
            required
            value={at}
            onChange={(e) => e.target.value && sleepTimerAt.set(e.target.value)}
            className={styles.time}
          />
        </label>
      )}
    </>
  )
}

function SongMenu() {
  const { current, station } = usePlayer()
  const t = useT()
  if (!current || station?.isLive) return null
  return (
    <TrackMenu
      track={current}
      trigger={
        <button type="button" className={styles.pill} aria-label={t.track.more(current.title)}>
          {t.nowPlaying.songMenu}
        </button>
      }
    />
  )
}
