"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  Check,
  ChevronDown,
  Palette,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { Slider } from "@/components/ui/slider"
import { formatCount, formatDuration, timeAgo } from "@/lib/format"
import { genreLabel } from "@/lib/genres"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import {
  NOW_PLAYING_STYLES,
  type NowPlayingStyle,
  setNowPlayingStyle,
  useNowPlayingStyle,
} from "./now-playing-style"
import { usePlayer } from "./player-provider"
import { useCoverColors } from "./use-cover-colors"

function first(value: number | readonly number[]): number {
  return typeof value === "number" ? value : (value[0] ?? 0)
}

/** 진한 바탕을 쓰는 스타일은 밝은 모드에서도 흰 글자를 써요 */
const DARK_STYLES: NowPlayingStyle[] = ["vivid", "blur", "flow"]

type Panel = "queue" | "info"

/** 재생 바에서 곡을 누르면 열리는 전체 화면 */
export function NowPlaying({ onClose }: { onClose: () => void }) {
  const { current } = usePlayer()
  const style = useNowPlayingStyle()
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
      className={cn(
        "np-root fixed inset-0 z-[60] flex animate-in flex-col overflow-hidden bg-background text-foreground duration-300 slide-in-from-bottom",
        DARK_STYLES.includes(style) && "np-dark"
      )}
      style={
        {
          "--np-c1": colors.base,
          "--np-c2": colors.palette[1],
          "--np-c3": colors.palette[2],
        } as React.CSSProperties
      }
    >
      <Backdrop style={style} track={current} />

      <div className="relative flex min-h-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 md:px-5">
          <button
            type="button"
            onClick={onClose}
            className="grid size-10 place-items-center rounded-full hover:bg-foreground/10"
            aria-label="닫기"
            title="닫기 (Esc)"
          >
            <ChevronDown className="size-6" />
          </button>
          <span className="text-xs font-semibold text-muted-foreground">지금 재생 중</span>
          <StylePicker value={style} />
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto md:grid md:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] md:gap-16 md:overflow-hidden md:px-14 md:pb-10 lg:gap-24">
          {/* 커버 · 곡 정보 · 컨트롤 */}
          <div className="flex flex-col gap-6 px-6 pt-4 md:justify-center md:px-0 md:pt-0">
            <Cover track={current} glow={style === "soft"} />
            <TrackInfo track={current} onNavigate={onClose} />
            <Controls />
          </div>

          {/* 다음 곡 · 정보 */}
          <SidePanel track={current} onNavigate={onClose} />
        </div>
      </div>
    </div>
  )
}

function Backdrop({ style, track }: { style: NowPlayingStyle; track: Track }) {
  if (style === "soft" || style === "vivid") {
    return <div className={cn("absolute inset-0", style === "soft" ? "np-bg-soft" : "np-bg-vivid")} aria-hidden />
  }
  if (style === "blur") {
    return (
      <div className="absolute inset-0 overflow-hidden" aria-hidden>
        <CoverArt
          hue={track.coverHue}
          src={track.coverUrl}
          className="absolute inset-0 size-full scale-125 rounded-none blur-3xl saturate-150"
        />
        <div className="absolute inset-0 bg-black/45" />
      </div>
    )
  }
  return (
    <div className="np-bg-flow absolute inset-0 overflow-hidden" aria-hidden>
      <div className="np-blob -top-[15%] -left-[10%] h-[70%] w-[60%] bg-[var(--np-c1)]" />
      <div
        className="np-blob top-[10%] -right-[12%] h-[65%] w-[55%] bg-[var(--np-c2)]"
        style={{ animationDelay: "-5s", animationDuration: "21s" }}
      />
      <div
        className="np-blob -bottom-[25%] left-[25%] h-[60%] w-[60%] bg-[var(--np-c3)]"
        style={{ animationDelay: "-10s", animationDuration: "25s" }}
      />
      <div className="absolute inset-0 bg-black/25" />
    </div>
  )
}

/** 큰 커버. 기본 스타일에서는 커버를 흐리게 복사해 바로 아래에 빛처럼 깔아요 */
function Cover({ track, glow }: { track: Track; glow: boolean }) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[min(80vw,22rem)] md:mx-0 md:max-w-[min(100%,46vh)]">
      {glow && (
        <CoverArt
          hue={track.coverHue}
          src={track.coverUrl}
          className="absolute inset-0 size-full translate-y-6 scale-95 rounded-xl opacity-70 blur-2xl saturate-150"
        />
      )}
      <CoverArt
        hue={track.coverHue}
        src={track.coverUrl}
        className={cn("relative size-full rounded-xl", !glow && "shadow-2xl shadow-black/40")}
      />
    </div>
  )
}

function TrackInfo({ track, onNavigate }: { track: Track; onNavigate: () => void }) {
  return (
    <div className="min-w-0">
      <Link
        href={`/track/${track.id}`}
        onClick={onNavigate}
        className="block truncate text-2xl font-extrabold tracking-tight hover:underline md:text-[1.75rem]"
      >
        {track.title}
      </Link>
      <Link
        href={`/artist/${track.artist.handle}`}
        onClick={onNavigate}
        className="mt-0.5 block truncate text-base font-semibold text-muted-foreground hover:text-foreground hover:underline"
      >
        {track.artist.name}
      </Link>
    </div>
  )
}

function Controls() {
  const { current, isPlaying, position, volume, toggle, next, prev, seek, setVolume } = usePlayer()
  if (!current) return null
  const remaining = Math.max(0, current.durationSec - position)

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Slider
          aria-label="재생 위치"
          value={[position]}
          max={current.durationSec || 1}
          step={1}
          onValueChange={(v) => seek(first(v))}
          className="[&_[data-slot=slider-range]]:bg-foreground [&_[data-slot=slider-thumb]]:border-0 [&_[data-slot=slider-thumb]]:bg-foreground [&_[data-slot=slider-track]]:bg-foreground/15"
        />
        <div className="mt-2 flex justify-between text-xs font-semibold text-muted-foreground tabular-nums">
          <span>{formatDuration(position)}</span>
          <span>-{formatDuration(remaining)}</span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-8">
        <button
          type="button"
          onClick={prev}
          aria-label="이전 곡"
          className="grid size-12 place-items-center rounded-full hover:bg-foreground/10"
        >
          <SkipBack className="size-6 fill-current" />
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-label={isPlaying ? "일시정지" : "재생"}
          className="grid size-16 place-items-center rounded-full bg-foreground text-background transition-transform hover:scale-105 active:scale-95"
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
          aria-label="다음 곡"
          className="grid size-12 place-items-center rounded-full hover:bg-foreground/10"
        >
          <SkipForward className="size-6 fill-current" />
        </button>
      </div>

      {/* 볼륨은 컴퓨터에서만 (휴대폰은 기기 버튼으로 조절해요) */}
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
          className="[&_[data-slot=slider-range]]:bg-foreground/70 [&_[data-slot=slider-thumb]]:border-0 [&_[data-slot=slider-thumb]]:bg-foreground [&_[data-slot=slider-track]]:bg-foreground/15"
        />
      </div>
    </div>
  )
}

function SidePanel({ track, onNavigate }: { track: Track; onNavigate: () => void }) {
  const [panel, setPanel] = useState<Panel>("queue")
  const tabs: { id: Panel; label: string }[] = [
    { id: "queue", label: "다음 곡" },
    { id: "info", label: "곡 정보" },
  ]

  return (
    <section className="flex min-h-0 flex-col px-6 pt-10 pb-8 md:px-0 md:pt-8 md:pb-0">
      <div role="tablist" className="flex shrink-0 gap-6 text-sm font-bold">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={panel === t.id}
            onClick={() => setPanel(t.id)}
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
      <div className="mt-5 min-h-0 flex-1 md:overflow-y-auto md:pr-2">
        {panel === "queue" ? <QueueList /> : <TrackDetails track={track} onNavigate={onNavigate} />}
      </div>
    </section>
  )
}

function QueueList() {
  const { current, queue, play } = usePlayer()
  const index = current ? queue.findIndex((t) => t.id === current.id) : -1
  const upcoming = index >= 0 ? queue.slice(index + 1) : []

  if (upcoming.length === 0) {
    return (
      <p className="py-6 text-sm leading-relaxed text-muted-foreground">
        다음에 나올 곡이 없어요.
        <br />
        차트나 플레이리스트에서 &lsquo;전체 재생&rsquo;을 누르면 여기에 이어서 쌓여요.
      </p>
    )
  }

  return (
    <ol className="-mx-2 flex flex-col">
      {upcoming.map((t) => (
        <li key={t.id}>
          <button
            type="button"
            onClick={() => play(t, queue)}
            className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-foreground/8"
          >
            <CoverArt hue={t.coverHue} src={t.coverUrl} className="size-11" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{t.title}</span>
              <span className="block truncate text-xs text-muted-foreground">{t.artist.name}</span>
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
    { label: "장르", value: genreLabel(track.genre) },
    { label: "올린 날", value: timeAgo(track.createdAt) },
    { label: "루프 수", value: formatCount(track.stats.loops) },
    { label: "좋아요", value: formatCount(track.stats.likes) },
  ]
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {rows.map((r) => (
          <div key={r.label}>
            <dt className="text-xs font-semibold text-muted-foreground">{r.label}</dt>
            <dd className="mt-1 text-base font-bold tabular-nums">{r.value}</dd>
          </div>
        ))}
      </dl>
      {track.description && (
        <p className="text-sm leading-relaxed whitespace-pre-line text-foreground/85">{track.description}</p>
      )}
      <Link
        href={`/track/${track.id}`}
        onClick={onNavigate}
        className="self-start rounded-full border border-foreground/20 px-4 py-2 text-sm font-semibold hover:bg-foreground/10"
      >
        곡 페이지에서 댓글 보기
      </Link>
    </div>
  )
}

/** 오른쪽 위 버튼: 배경 스타일 고르기 */
function StylePicker({ value }: { value: NowPlayingStyle }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="grid size-10 place-items-center rounded-full hover:bg-foreground/10"
        aria-label="화면 스타일"
        title="화면 스타일"
      >
        <Palette className="size-5" />
      </button>
      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-10 cursor-default"
            aria-label="스타일 메뉴 닫기"
            onClick={() => setOpen(false)}
          />
          <div
            role="menu"
            className="absolute top-12 right-0 z-20 w-64 animate-in rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-2xl duration-150 fade-in zoom-in-95"
          >
            <p className="px-3 pt-2 pb-1 text-xs font-semibold text-muted-foreground">화면 스타일</p>
            {NOW_PLAYING_STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="menuitemradio"
                aria-checked={value === s.id}
                onClick={() => {
                  setNowPlayingStyle(s.id)
                  setOpen(false)
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-accent"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{s.label}</span>
                  <span className="block text-xs text-muted-foreground">{s.description}</span>
                </span>
                {value === s.id && <Check className="size-4 text-primary" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
