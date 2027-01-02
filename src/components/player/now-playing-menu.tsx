"use client"

import { type ReactElement, type ReactNode, useSyncExternalStore } from "react"
import { Popover } from "@base-ui/react/popover"
import {
  Check,
  Clapperboard,
  Clock,
  Disc3,
  GalleryHorizontalEnd,
  Languages,
  LayoutPanelLeft,
  Lightbulb,
  Maximize,
  MicVocal,
  Minus,
  Palette,
  Plus,
  Snowflake,
  Sparkles,
  Type,
} from "lucide-react"

import { useT } from "@/lib/i18n/locale"
import type { Lyrics } from "@/lib/lyrics/format"
import { cn } from "@/lib/utils"
import { glowBrightness, glowFirst, glowOn, glowOwnColors, glowSecond, glowThickness } from "./glass/glow-settings"
import { setLyricReadingsEnabled, useLyricReadings } from "./lyric-readings"
import { LYRICS_DELAY_STEP, nudgeLyricsDelay, setLyricsDelay, useLyricsDelay } from "./lyrics-delay"
import { setMotionArtworkEnabled, useMotionArtworkEnabled } from "./motion-artwork"
import { NOW_PLAYING_MODES, type NowPlayingMode, setNowPlayingMode } from "./now-playing-mode"
import { setSnowfallEnabled, useSnowAvailable, useSnowfallEnabled } from "./snowfall"

const MODE_ICONS: Record<NowPlayingMode, typeof Disc3> = {
  classic: LayoutPanelLeft,
  cover: Sparkles,
  words: Type,
  immersive: Maximize,
  vinyl: Disc3,
  shelf: GalleryHorizontalEnd,
  lyrics: MicVocal,
  clock: Clock,
}

/** 재생 화면의 Esc 닫기가 메뉴 안에서 누른 Esc는 건너뛰게 붙이는 표시 */
export const NOW_PLAYING_MENU_ATTR = "data-np-menu"

const rowClass = cn(
  "flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm outline-none select-none",
  "hover:bg-foreground/10 focus-visible:bg-foreground/10",
  "[&_svg]:size-[1.125rem] [&_svg]:shrink-0"
)

const popupClass = cn(
  // 재생 화면은 늘 어두운 색이라, 바깥(body)에 붙는 메뉴도 같은 어두운 색을 써요
  "np-dark rounded-[1.35rem] bg-[rgb(38_38_41/0.62)] p-2 text-popover-foreground shadow-[0_18px_60px_rgb(0_0_0/0.5)] ring-1 ring-white/10",
  "outline-none backdrop-blur-2xl backdrop-saturate-150",
  "origin-(--transform-origin) transition-[scale,opacity] duration-200",
  "data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0"
)

/** A card above one of the round buttons */
export function GlassPopover({
  trigger,
  label,
  className,
  children,
}: {
  trigger: ReactElement
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <Popover.Root>
      <Popover.Trigger render={trigger} />
      <Popover.Portal>
        <Popover.Positioner side="top" sideOffset={14} collisionPadding={16} className="z-[70]">
          <Popover.Popup {...{ [NOW_PLAYING_MENU_ATTR]: "" }} aria-label={label} className={cn(popupClass, className)}>
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** 화면 모드 고르기 */
export function ModeList({ mode }: { mode: NowPlayingMode }) {
  const t = useT().nowPlaying
  return (
    <div role="radiogroup" aria-label={t.view}>
      {NOW_PLAYING_MODES.map((m) => {
        const Icon = MODE_ICONS[m.id]
        const active = mode === m.id
        const copy = t.modes[m.id]
        return (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setNowPlayingMode(m.id)}
            title={copy.description}
            className={cn(rowClass, active ? "font-semibold" : "text-foreground/80")}
          >
            <Icon className={active ? "" : "text-muted-foreground"} />
            {copy.label}
            {active && <Check className="ml-auto" />}
          </button>
        )
      })}
    </div>
  )
}

/** 테두리 빛, 가사, 커버 설정 */
export function PlayerSettings({ lyrics }: { lyrics: Lyrics | null | undefined }) {
  return (
    <>
      <GlowSettings />
      <Divider />
      {/* 지금 곡에 시간이 맞춰진 가사가 있을 때만 싱크를 보여 줘요 */}
      {lyrics?.synced && <DelayStepper />}
      <ReadingsToggle lyrics={lyrics} />
      <MotionArtworkToggle />
      <SnowfallToggle />
    </>
  )
}

function GlowSettings() {
  const t = useT().nowPlaying.glow
  const on = glowOn.useValue()
  const own = glowOwnColors.useValue()
  const first = glowFirst.useValue()
  const second = glowSecond.useValue()
  return (
    <>
      <MenuSwitch on={on} onToggle={() => glowOn.set(!on)} icon={Lightbulb} label={t.label} />
      {on && (
        <>
          <GlowSlider label={t.thickness} setting={glowThickness} />
          <GlowSlider label={t.brightness} setting={glowBrightness} />
          <MenuSwitch on={own} onToggle={() => glowOwnColors.set(!own)} icon={Palette} label={t.ownColors} />
          {own && (
            <div className="flex justify-end gap-2.5 px-3 pt-1 pb-2">
              {[
                { value: first, set: glowFirst.set, label: t.firstColor },
                { value: second, set: glowSecond.set, label: t.secondColor },
              ].map((color) => (
                <label
                  key={color.label}
                  title={color.label}
                  className="size-9 cursor-pointer rounded-full ring-2 ring-white/70 ring-offset-2 ring-offset-transparent focus-within:ring-white"
                  style={{ background: color.value }}
                >
                  <input
                    type="color"
                    aria-label={color.label}
                    value={color.value}
                    onChange={(e) => color.set(e.target.value)}
                    className="size-full cursor-pointer opacity-0"
                  />
                </label>
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}

function GlowSlider({ label, setting }: { label: string; setting: typeof glowThickness }) {
  const value = setting.useValue()
  return (
    <label className="flex h-9 items-center gap-4 px-3 text-sm">
      <span className="w-12 shrink-0 text-foreground/80">{label}</span>
      <span className="relative h-5 flex-1">
        <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-white/18">
          <span className="block h-full rounded-full bg-white/85" style={{ width: `${value * 100}%` }} />
        </span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={value}
          onChange={(e) => setting.set(Number(e.target.value))}
          className="absolute inset-0 w-full cursor-pointer opacity-0"
        />
      </span>
    </label>
  )
}

function MenuSwitch({
  on,
  onToggle,
  icon: Icon,
  label,
  title,
  note,
}: {
  on: boolean
  onToggle: () => void
  icon: typeof Clapperboard
  label: string
  title?: string
  note?: string | null
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      title={title}
      className={cn(rowClass, note && "h-auto min-h-10 py-1.5")}
    >
      <Icon className="text-muted-foreground" />
      {note ? (
        <span className="flex min-w-0 flex-col text-left">
          <span>{label}</span>
          <span className="text-xs font-normal text-muted-foreground" aria-live="polite">
            {note}
          </span>
        </span>
      ) : (
        label
      )}
      <span
        aria-hidden
        className={cn(
          "ml-auto flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors",
          on ? "bg-foreground" : "bg-foreground/20"
        )}
      >
        <span
          className={cn(
            "size-4 rounded-full bg-background shadow transition-transform",
            on ? "translate-x-4" : "translate-x-0"
          )}
        />
      </span>
    </button>
  )
}

function ReadingsToggle({ lyrics }: { lyrics: Lyrics | null | undefined }) {
  const { available, enabled, status } = useLyricReadings(lyrics)
  const t = useT().nowPlaying
  if (!available) return null
  const note = enabled && status === "loading" ? t.readingsLoading : enabled && status === "error" ? t.readingsFailed : null
  return (
    <>
      <MenuSwitch
        on={enabled}
        onToggle={() => setLyricReadingsEnabled(!enabled)}
        icon={Languages}
        label={t.showReadings}
        note={note}
      />
    </>
  )
}

/** 앨범에 움직이는 커버가 있으면 그림 대신 영상으로 보여 줘요 (Cider의 애니메이션 아트워크) */
function MotionArtworkToggle() {
  const on = useMotionArtworkEnabled()
  const t = useT().nowPlaying
  return (
    <MenuSwitch
      on={on}
      onToggle={() => setMotionArtworkEnabled(!on)}
      icon={Clapperboard}
      label={t.animatedArtwork}
      title={t.animatedArtworkHint}
    />
  )
}

function SnowfallToggle() {
  const available = useSnowAvailable()
  const on = useSnowfallEnabled()
  const t = useT().nowPlaying
  if (!available) return null
  return (
    <MenuSwitch
      on={on}
      onToggle={() => setSnowfallEnabled(!on)}
      icon={Snowflake}
      label={t.snowfall}
      title={t.snowfallHint}
    />
  )
}

function Divider() {
  return <div className="mx-2 my-1.5 h-px bg-foreground/10" aria-hidden />
}

/** 가사가 소리보다 빠르거나 늦을 때 0.1초씩 맞춰요. 기본값은 0초 */
function DelayStepper() {
  const delay = useLyricsDelay()
  const t = useT().nowPlaying
  const value = t.delayValue(delay)
  const step = "grid size-8 place-items-center rounded-full hover:bg-foreground/15 [&_svg]:size-4"
  return (
    <div role="group" aria-label={t.lyricsSync} className="px-3 pt-1 pb-1.5">
      <div className="flex h-7 items-center justify-between text-xs font-semibold text-muted-foreground">
        {t.lyricsSync}
        {delay !== 0 && (
          <button
            type="button"
            onClick={() => setLyricsDelay(0)}
            className="rounded-md px-1.5 py-0.5 hover:bg-foreground/10 hover:text-foreground"
          >
            {t.resetDelay}
          </button>
        )}
      </div>
      <div className="flex items-center justify-between rounded-full bg-foreground/10 p-0.5">
        <button
          type="button"
          onClick={() => nudgeLyricsDelay(-LYRICS_DELAY_STEP)}
          aria-label={t.lyricsFaster}
          title={t.lyricsLater}
          className={step}
        >
          <Minus />
        </button>
        <span className="text-sm font-semibold tabular-nums" aria-live="polite">
          {value}
        </span>
        <button
          type="button"
          onClick={() => nudgeLyricsDelay(LYRICS_DELAY_STEP)}
          aria-label={t.lyricsSlower}
          title={t.lyricsSooner}
          className={step}
        >
          <Plus />
        </button>
      </div>
    </div>
  )
}

/** 브라우저 전체 화면. 아이폰 사파리처럼 지원하지 않으면 메뉴에서 빼요 */
export function useFullscreen() {
  const active = useSyncExternalStore(subscribeFullscreen, () => document.fullscreenElement !== null, () => false)
  const supported = useSyncExternalStore(subscribeNothing, () => document.fullscreenEnabled, () => false)

  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    else void document.documentElement.requestFullscreen().catch(() => undefined)
  }

  return { supported, active, toggle }
}

function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange)
  return () => document.removeEventListener("fullscreenchange", onChange)
}

const subscribeNothing = () => () => {}
