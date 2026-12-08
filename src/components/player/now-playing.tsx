"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  ChevronDown,
  Disc3,
  LayoutPanelLeft,
  Maximize,
  MicVocal,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { Slider } from "@/components/ui/slider"
import { albumHref, artistHref, formatDuration, formatReleaseDate } from "@/lib/format"
import type { Lyrics } from "@/lib/lyrics/format"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import {
  NOW_PLAYING_MODES,
  type NowPlayingMode,
  setNowPlayingMode,
  useNowPlayingMode,
} from "./now-playing-mode"
import { LiveBadge } from "./live-badge"
import { LyricsView } from "./lyrics-view"
import { RepeatButton, ShuffleButton } from "./play-mode-buttons"
import { usePlayer } from "./player-provider"
import { useCoverColors } from "./use-cover-colors"
import { type LyricsState, useLyrics } from "./use-lyrics"

function first(value: number | readonly number[]): number {
  return typeof value === "number" ? value : (value[0] ?? 0)
}

const MODE_ICONS: Record<NowPlayingMode, typeof Disc3> = {
  classic: LayoutPanelLeft,
  immersive: Maximize,
  vinyl: Disc3,
  lyrics: MicVocal,
}

/** 재생 바에서 곡을 누르면 열리는 전체 화면. 왼쪽 위에서 모드를 바꿔요 */
export function NowPlaying({ onClose }: { onClose: () => void }) {
  const { current, isPlaying, station } = usePlayer()
  const mode = useNowPlayingMode()
  // 라이브 라디오는 곡을 알 수 없어서 가사도 찾지 않아요
  const lyrics = useLyrics(station?.isLive ? null : current)
  const colors = useCoverColors(current)

  // 열려 있는 동안 뒤 페이지가 같이 스크롤되지 않게 막고, Esc로 닫아요
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", onKey)
    }
  }, [onClose])

  if (!current) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="지금 재생 중"
      data-titlebar="dark"
      className="np-root np-dark fixed inset-0 z-[60] flex animate-in flex-col overflow-hidden bg-background text-foreground duration-300 slide-in-from-bottom"
      style={{ "--np-c1": colors.base } as React.CSSProperties}
    >
      {mode === "immersive" ? <CoverBackdrop track={current} /> : <div className="np-bg absolute inset-0" aria-hidden />}

      <div className="relative flex min-h-0 flex-1 flex-col">
        <header
          data-drag
          className="desktop-traffic-inset flex shrink-0 items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 md:gap-3 md:px-5"
        >
          <button
            type="button"
            onClick={onClose}
            className="grid size-10 place-items-center rounded-full hover:bg-foreground/10"
            aria-label="닫기"
            title="닫기 (Esc)"
          >
            <ChevronDown className="size-6" />
          </button>
          <ModePicker value={mode} />
        </header>

        {mode === "classic" && <ClassicLayout track={current} lyrics={lyrics} onNavigate={onClose} />}
        {mode === "immersive" && <ImmersiveLayout track={current} lyrics={lyrics} onNavigate={onClose} />}
        {mode === "vinyl" && <VinylLayout track={current} playing={isPlaying} onNavigate={onClose} />}
        {mode === "lyrics" && <LyricsLayout track={current} lyrics={lyrics} onNavigate={onClose} />}
      </div>
    </div>
  )
}

/* ───────────── 모드별 화면 ───────────── */

/** 기본: 왼쪽 큰 커버와 컨트롤, 오른쪽 다음 곡·곡 정보 */
type LayoutProps = { track: Track; lyrics: LyricsState; onNavigate: () => void }

function ClassicLayout({ track, lyrics, onNavigate }: LayoutProps) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto md:grid md:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] md:gap-16 md:overflow-hidden md:px-14 md:pb-10 lg:gap-24">
      <div className="flex flex-col gap-6 px-6 pt-4 md:justify-center md:px-0 md:pt-0">
        <div className="mx-auto aspect-square w-full max-w-[min(80vw,22rem)] md:mx-0 md:max-w-[min(100%,46vh)]">
          <CoverArt
            hue={track.coverHue}
            src={track.coverUrl}
            className="size-full rounded-xl shadow-2xl shadow-black/40"
          />
        </div>
        <TrackInfo track={track} onNavigate={onNavigate} />
        <Controls />
      </div>
      <SidePanel
        track={track}
        lyrics={lyrics.lyrics}
        onNavigate={onNavigate}
        className="px-6 pt-10 pb-8 md:px-0 md:pt-8 md:pb-0"
      />
    </div>
  )
}

/** 몰입: 커버가 화면을 채우고, 정보와 목록은 유리 카드에 떠 있어요 */
function ImmersiveLayout({ track, lyrics, onNavigate }: LayoutProps) {
  return (
    <div className="flex min-h-0 flex-1 items-end justify-between gap-6 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:p-8">
      <div className="np-glass flex w-full max-w-md flex-col gap-4 rounded-3xl p-5">
        <TrackInfo track={track} onNavigate={onNavigate} size="md" />
        <Controls compact />
      </div>
      <div className="np-glass hidden w-80 flex-col self-stretch overflow-hidden rounded-3xl md:flex lg:w-96">
        <SidePanel track={track} lyrics={lyrics.lyrics} onNavigate={onNavigate} className="p-5" />
      </div>
    </div>
  )
}

/** 바이닐: 재킷에서 LP판이 빠져나와 돌아가요 */
function VinylLayout({
  track,
  playing,
  onNavigate,
}: {
  track: Track
  playing: boolean
  onNavigate: () => void
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-8 overflow-y-auto px-6 pt-6 pb-10 md:flex-row md:justify-center md:gap-16 md:overflow-hidden md:px-14 md:pt-0 lg:gap-24">
      <Vinyl track={track} playing={playing} />
      <div className="flex w-full max-w-sm flex-col gap-6">
        <TrackInfo track={track} onNavigate={onNavigate} />
        <Controls />
        <div className="hidden md:block">
          <p className="mb-2 text-xs font-bold text-muted-foreground">다음 곡</p>
          <QueueList limit={3} />
        </div>
      </div>
    </div>
  )
}

/** 가사: 가사가 화면을 채우고, 부르는 줄은 글자에 색이 차올라요 */
function LyricsLayout({ track, lyrics: { lyrics, instrumental }, onNavigate }: LayoutProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {lyrics ? (
        <LyricsView lyrics={lyrics} variant="focus" className="flex-1 px-6 md:px-16 lg:px-24" />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
          <CoverArt
            hue={track.coverHue}
            src={track.coverUrl}
            className="size-48 rounded-xl shadow-2xl shadow-black/40 md:size-64"
          />
          <p className="text-sm text-muted-foreground">
            {lyrics === undefined
              ? "가사를 찾는 중이에요…"
              : instrumental
                ? "연주곡이라 가사가 없어요."
                : "이 곡은 가사를 찾지 못했어요."}
          </p>
        </div>
      )}
      <div className="grid shrink-0 items-center gap-4 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] md:grid-cols-[1fr_minmax(0,26rem)_1fr] md:px-8 md:pb-6">
        <div className="flex min-w-0 items-center gap-3">
          <CoverArt hue={track.coverHue} src={track.coverUrl} className="size-12 rounded-md" />
          <TrackInfo track={track} onNavigate={onNavigate} size="sm" />
        </div>
        <Controls compact />
      </div>
    </div>
  )
}

/* ───────────── 배경·그림 ───────────── */

function CoverBackdrop({ track }: { track: Track }) {
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden>
      <CoverArt
        hue={track.coverHue}
        src={track.coverUrl}
        plain
        className="np-kenburns absolute inset-0 size-full rounded-none brightness-[0.8]"
      />
      {/* 글자가 잘 읽히게 아래쪽과 오른쪽을 어둡게 */}
      <div className="absolute inset-0 bg-[linear-gradient(0deg,rgb(0_0_0/0.6),transparent_45%),linear-gradient(90deg,transparent_50%,rgb(0_0_0/0.45))]" />
    </div>
  )
}

/**
 * 재킷(커버)과 LP판. 판 가운데 라벨에도 커버가 들어가요.
 * 재생하면 판이 오른쪽으로 빠져나와 돌고, 멈추면 재킷 안으로 들어가며 멈춰요.
 */
function Vinyl({ track, playing }: { track: Track; playing: boolean }) {
  return (
    <div
      className="relative shrink-0 [--vs:min(60vw,16rem)] md:[--vs:min(28vw,50vh,22rem)]"
      style={{ width: "calc(var(--vs) * 1.5)", height: "var(--vs)" }}
    >
      <div
        className="absolute left-0 rounded-full shadow-[0_30px_70px_rgb(0_0_0/0.6)] transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{
          top: "calc(var(--vs) * 0.02)",
          width: "calc(var(--vs) * 0.96)",
          height: "calc(var(--vs) * 0.96)",
          transform: `translateX(calc(var(--vs) * ${playing ? 0.5 : 0.08}))`,
        }}
      >
        <div className="np-disc absolute inset-0" data-paused={playing ? undefined : ""}>
          <div className="absolute inset-[32%] overflow-hidden rounded-full ring-2 ring-black/60">
            <CoverArt hue={track.coverHue} src={track.coverUrl} plain className="size-full rounded-none" />
            <span className="absolute top-1/2 left-1/2 size-[8%] -translate-1/2 rounded-full bg-neutral-950 ring-2 ring-white/25" />
          </div>
        </div>
        <div className="np-sheen pointer-events-none absolute inset-0" />
      </div>
      <CoverArt
        hue={track.coverHue}
        src={track.coverUrl}
        className="absolute top-0 left-0 z-10 size-[var(--vs)] rounded-[4px] shadow-[24px_0_50px_rgb(0_0_0/0.55)]"
      >
        <span className="absolute inset-y-0 right-0 w-px bg-white/15" aria-hidden />
      </CoverArt>
    </div>
  )
}

/* ───────────── 공통 조각 ───────────── */

function TrackInfo({
  track,
  onNavigate,
  size = "lg",
}: {
  track: Track
  onNavigate: () => void
  size?: "lg" | "md" | "sm"
}) {
  return (
    <div className="min-w-0">
      <Link
        href={albumHref(track)}
        onClick={onNavigate}
        className={cn(
          "block truncate font-extrabold tracking-tight hover:underline",
          size === "lg" ? "text-2xl md:text-[1.75rem]" : size === "md" ? "text-xl" : "text-base"
        )}
      >
        {track.title}
      </Link>
      <Link
        href={artistHref(track)}
        onClick={onNavigate}
        className={cn(
          "mt-0.5 block truncate font-semibold text-muted-foreground hover:text-foreground hover:underline",
          size === "lg" ? "text-base" : size === "md" ? "text-sm" : "text-xs"
        )}
      >
        {track.artistName}
      </Link>
    </div>
  )
}

const SLIDER_CLASS =
  "[&_[data-slot=slider-range]]:bg-foreground [&_[data-slot=slider-thumb]]:border-0 [&_[data-slot=slider-thumb]]:bg-foreground [&_[data-slot=slider-track]]:bg-foreground/15"

function Controls({ compact = false }: { compact?: boolean }) {
  const {
    current,
    station,
    isPlaying,
    position,
    duration,
    volume,
    toggle,
    next,
    prev,
    seek,
    setVolume,
  } = usePlayer()
  if (!current) return null
  const remaining = Math.max(0, duration - position)
  const live = station?.isLive === true

  return (
    <div className={cn("flex flex-col", compact ? "gap-3" : "gap-4")}>
      {live ? (
        <LiveBadge className="self-center" />
      ) : (
        <div>
          <Slider
            aria-label="재생 위치"
            value={[position]}
            max={duration || 1}
            step={1}
            onValueChange={(v) => seek(first(v))}
            className={SLIDER_CLASS}
          />
          <div className="mt-2 flex justify-between text-xs font-semibold text-muted-foreground tabular-nums">
            <span>{formatDuration(position)}</span>
            <span>-{formatDuration(remaining)}</span>
          </div>
        </div>
      )}

      <div className={cn("flex items-center justify-between", compact ? "px-1" : "px-2")}>
        <ShuffleButton className="size-10" iconClassName="size-5" />
        <button
          type="button"
          onClick={prev}
          disabled={live}
          aria-label="이전 곡"
          className="grid size-12 place-items-center rounded-full hover:bg-foreground/10 disabled:opacity-35"
        >
          <SkipBack className="size-6 fill-current" />
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-label={isPlaying ? "일시정지" : "재생"}
          className={cn(
            "grid place-items-center rounded-full bg-foreground text-background transition-transform hover:scale-105 active:scale-95",
            compact ? "size-14" : "size-16"
          )}
        >
          {isPlaying ? (
            <Pause className="size-7 fill-current" />
          ) : (
            <Play className="size-7 translate-x-0.5 fill-current" />
          )}
        </button>
        <button
          type="button"
          onClick={next}
          disabled={live}
          aria-label="다음 곡"
          className="grid size-12 place-items-center rounded-full hover:bg-foreground/10 disabled:opacity-35"
        >
          <SkipForward className="size-6 fill-current" />
        </button>
        <RepeatButton className="size-10" iconClassName="size-5" />
      </div>

      {/* 볼륨은 컴퓨터에서만 (휴대폰은 기기 버튼으로 조절해요) */}
      {!compact && (
        <div className="hidden items-center gap-3 text-muted-foreground md:flex">
          <button
            type="button"
            onClick={() => setVolume(volume > 0 ? 0 : 0.8)}
            aria-label={volume > 0 ? "음소거" : "음소거 해제"}
            className="hover:text-foreground"
          >
            {volume > 0 ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </button>
          <Slider
            aria-label="볼륨"
            value={[volume * 100]}
            max={100}
            step={1}
            onValueChange={(v) => setVolume(first(v) / 100)}
            className={SLIDER_CLASS}
          />
        </div>
      )}
    </div>
  )
}

type Panel = "lyrics" | "queue" | "info"

function SidePanel({
  track,
  lyrics,
  onNavigate,
  className,
}: {
  track: Track
  lyrics: Lyrics | null | undefined
  onNavigate: () => void
  className?: string
}) {
  // 고르기 전에는 가사가 있으면 가사, 없으면 다음 곡을 보여줘요
  const [picked, setPicked] = useState<Panel | null>(null)
  const panel: Panel = picked === "lyrics" && !lyrics ? "queue" : (picked ?? (lyrics ? "lyrics" : "queue"))
  const tabs: { id: Panel; label: string }[] = [
    ...(lyrics ? [{ id: "lyrics" as const, label: "가사" }] : []),
    { id: "queue", label: "다음 곡" },
    { id: "info", label: "곡 정보" },
  ]

  return (
    <section className={cn("flex min-h-0 flex-1 flex-col", className)}>
      <div role="tablist" className="flex shrink-0 gap-6 text-sm font-bold">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={panel === t.id}
            onClick={() => setPicked(t.id)}
            className={cn(
              "relative pb-2 transition-colors",
              panel === t.id
                ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      {panel === "lyrics" && lyrics ? (
        <LyricsView lyrics={lyrics} variant="panel" className="mt-2 h-[55vh] md:h-auto md:flex-1" />
      ) : (
        <div className="mt-5 min-h-0 flex-1 md:overflow-y-auto md:pr-2">
          {panel === "queue" ? <QueueList /> : <TrackDetails track={track} onNavigate={onNavigate} />}
        </div>
      )}
    </section>
  )
}

function QueueList({ limit }: { limit?: number }) {
  const { queue, queueIndex, repeat, station, jumpTo } = usePlayer()
  // 재생 목록에서 몇 번째 자리인지도 같이 들고 다녀요 (같은 곡이 두 번 있을 수 있어요)
  const withIndex = queue.map((track, at) => ({ track, at }))
  // 전체 반복이면 마지막 곡 다음에 처음 곡들이 이어져요
  const following =
    queueIndex < 0
      ? []
      : repeat === "all"
        ? [...withIndex.slice(queueIndex + 1), ...withIndex.slice(0, queueIndex)]
        : withIndex.slice(queueIndex + 1)
  const upcoming = limit ? following.slice(0, limit) : following

  if (repeat === "one" && !station) {
    return <p className="py-2 text-sm text-muted-foreground">지금 곡을 계속 반복하고 있어요.</p>
  }

  if (upcoming.length === 0 && station) {
    return (
      <p className="py-2 text-sm text-muted-foreground">
        {station.isLive ? "생방송이라 다음 곡을 미리 볼 수 없어요." : "다음 곡은 라디오가 이어서 골라 줘요."}
      </p>
    )
  }

  if (upcoming.length === 0) {
    return (
      <p className="py-2 text-sm leading-relaxed text-muted-foreground">
        다음에 나올 곡이 없어요.
        <br />
        앨범이나 플레이리스트에서 &lsquo;전체 재생&rsquo;을 누르면 여기에 이어서 쌓여요.
      </p>
    )
  }

  return (
    <ol className="-mx-2 flex flex-col">
      {upcoming.map(({ track: t, at }) => (
        <li key={at}>
          <button
            type="button"
            onClick={() => jumpTo(at)}
            className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-foreground/8"
          >
            <CoverArt hue={t.coverHue} src={t.coverUrl} className="size-11" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{t.title}</span>
              <span className="block truncate text-xs text-muted-foreground">{t.artistName}</span>
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">{formatDuration(t.durationSec)}</span>
          </button>
        </li>
      ))}
    </ol>
  )
}

function TrackDetails({ track, onNavigate }: { track: Track; onNavigate: () => void }) {
  const rows = [
    { label: "앨범", value: track.albumName },
    { label: "장르", value: track.genre },
    { label: "발매일", value: track.releaseDate ? formatReleaseDate(track.releaseDate) : undefined },
    { label: "길이", value: track.durationSec ? formatDuration(track.durationSec) : undefined },
  ].filter((r) => r.value)
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
        {rows.map((r) => (
          <div key={r.label} className="min-w-0">
            <dt className="text-xs font-semibold text-muted-foreground">{r.label}</dt>
            <dd className="mt-1 truncate text-base font-bold tabular-nums">{r.value}</dd>
          </div>
        ))}
      </dl>
      {track.albumId && (
        <Link
          href={albumHref(track)}
          onClick={onNavigate}
          className="self-start rounded-full border border-foreground/20 px-4 py-2 text-sm font-semibold hover:bg-foreground/10"
        >
          앨범 보기
        </Link>
      )}
    </div>
  )
}

/** 왼쪽 위 모드 버튼 줄 */
function ModePicker({ value }: { value: NowPlayingMode }) {
  return (
    <div
      role="radiogroup"
      aria-label="화면 모드"
      className="flex gap-0.5 rounded-xl border border-foreground/10 bg-black/30 p-1 backdrop-blur-md"
    >
      {NOW_PLAYING_MODES.map((m) => {
        const Icon = MODE_ICONS[m.id]
        const active = value === m.id
        return (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setNowPlayingMode(m.id)}
            title={m.description}
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors",
              active ? "bg-foreground/20 text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="size-4" />
            {m.label}
          </button>
        )
      })}
    </div>
  )
}
