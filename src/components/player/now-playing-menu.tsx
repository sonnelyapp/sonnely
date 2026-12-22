"use client"

import { useState, useSyncExternalStore } from "react"
import { Popover } from "@base-ui/react/popover"
import {
  Check,
  ChevronDown,
  Clapperboard,
  Clock,
  Disc3,
  GalleryHorizontalEnd,
  Languages,
  LayoutPanelLeft,
  Maximize,
  Minimize2,
  MicVocal,
  Minus,
  PanelLeftOpen,
  Plus,
  Snowflake,
} from "lucide-react"

import { useT } from "@/lib/i18n/locale"
import type { Lyrics } from "@/lib/lyrics/format"
import { cn } from "@/lib/utils"
import { setLyricReadingsEnabled, useLyricReadings } from "./lyric-readings"
import { LYRICS_DELAY_STEP, nudgeLyricsDelay, setLyricsDelay, useLyricsDelay } from "./lyrics-delay"
import { setMotionArtworkEnabled, useMotionArtworkEnabled } from "./motion-artwork"
import { NOW_PLAYING_MODES, type NowPlayingMode, setNowPlayingMode } from "./now-playing-mode"
import { setSnowfallEnabled, useSnowAvailable, useSnowfallEnabled } from "./snowfall"

const MODE_ICONS: Record<NowPlayingMode, typeof Disc3> = {
  classic: LayoutPanelLeft,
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

/**
 * 재생 화면 왼쪽 위 메뉴 (Cider처럼 버튼 아래 떠 있는 카드).
 * 화면 모드, 가사 싱크, 전체 화면, 닫기를 한곳에 모았어요.
 */
export function NowPlayingMenu({
  mode,
  syncedLyrics,
  lyrics,
  onClose,
  className,
}: {
  mode: NowPlayingMode
  /** 지금 곡에 시간이 맞춰진 가사가 있을 때만 싱크를 보여 줘요 */
  syncedLyrics: boolean
  lyrics: Lyrics | null | undefined
  onClose: () => void
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const delay = useLyricsDelay()
  const fullscreen = useFullscreen()
  const t = useT().nowPlaying

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label={t.menu}
        title={t.menuTitle}
        className={cn(
          "grid size-10 place-items-center rounded-full outline-none hover:bg-foreground/10",
          "focus-visible:ring-2 focus-visible:ring-ring data-[popup-open]:bg-foreground/15",
          className
        )}
      >
        <PanelLeftOpen className="size-5" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={8} collisionPadding={12} className="z-[70]">
          <Popover.Popup
            {...{ [NOW_PLAYING_MENU_ATTR]: "" }}
            aria-label={t.menu}
            className={cn(
              // 재생 화면은 늘 어두운 색이라, 바깥(body)에 붙는 메뉴도 같은 어두운 색을 써요
              "np-dark w-64 rounded-2xl bg-popover/95 p-1.5 text-popover-foreground shadow-2xl ring-1 ring-foreground/10",
              "outline-none backdrop-blur-xl",
              "origin-(--transform-origin) transition-[scale,opacity] duration-150",
              "data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0"
            )}
          >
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

            {syncedLyrics && (
              <>
                <Divider />
                <DelayStepper delay={delay} />
              </>
            )}

            <ReadingsToggle lyrics={lyrics} />

            <Divider />
            <MotionArtworkToggle />
            <SnowfallToggle />
            {fullscreen.supported && (
              <button type="button" onClick={fullscreen.toggle} className={rowClass}>
                {fullscreen.active ? (
                  <Minimize2 className="text-muted-foreground" />
                ) : (
                  <Maximize className="text-muted-foreground" />
                )}
                {fullscreen.active ? t.exitFullscreen : t.fullscreen}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onClose()
              }}
              className={rowClass}
            >
              <ChevronDown className="text-muted-foreground" />
              {t.closePlayer}
            </button>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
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
        <span className="flex min-w-0 flex-col">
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
          "ml-auto flex h-5 w-9 items-center rounded-full p-0.5 transition-colors",
          on ? "bg-foreground" : "bg-foreground/20",
          "shrink-0"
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
      {!syncedDividerNeeded(lyrics) && <Divider />}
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

function syncedDividerNeeded(lyrics: Lyrics | null | undefined) {
  return lyrics?.synced === true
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
function DelayStepper({ delay }: { delay: number }) {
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
function useFullscreen() {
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
