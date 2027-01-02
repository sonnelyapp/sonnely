"use client"

import { Fragment, useRef, useState } from "react"
import Link from "next/link"
import { X } from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { albumHref, artistHref, formatDuration, formatReleaseDate } from "@/lib/format"
import { useLocale, useT } from "@/lib/i18n/locale"
import type { Lyrics } from "@/lib/lyrics/format"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { autoplaySetting } from "./autoplay"
import glass from "./glass/glass.module.css"
import { SeekLine, Transport } from "./glass/transport"
import { LyricsView } from "./lyrics-view"
import { usePlayer } from "./player-context"

/** 재생 화면 여러 모드가 같이 쓰는 조각: 곡 제목, 재생 컨트롤, 옆 칸(가사·다음 곡·곡 정보) */

const TITLE_SIZE = {
  xl: "text-2xl md:text-[clamp(1.9rem,3vw,3.2rem)] md:leading-[1.16]",
  lg: "text-2xl md:text-[1.75rem]",
  md: "text-xl",
  sm: "text-base",
}
const ARTIST_SIZE = { xl: "text-base md:text-lg", lg: "text-base", md: "text-sm", sm: "text-xs" }

export function TrackInfo({
  track,
  onNavigate,
  size = "lg",
}: {
  track: Track
  onNavigate: () => void
  size?: "xl" | "lg" | "md" | "sm"
}) {
  return (
    <div className="min-w-0">
      <Link
        href={albumHref(track)}
        onClick={onNavigate}
        className={cn(
          "block truncate font-extrabold tracking-tight hover:underline",
          TITLE_SIZE[size]
        )}
      >
        {track.title}
      </Link>
      <Link
        href={artistHref(track)}
        onClick={onNavigate}
        className={cn(
          "mt-0.5 block truncate font-semibold text-muted-foreground hover:text-foreground hover:underline",
          ARTIST_SIZE[size]
        )}
      >
        {track.artistName}
      </Link>
    </div>
  )
}

/** Seek line and the round playback buttons, the same in every mode */
export function Controls({ className }: { className?: string }) {
  return (
    <div className={cn(glass.scale, glass.stack, "np-hide np-hide-mouse", className)}>
      <SeekLine className="mb-0.5 w-[min(100%,24rem)]" />
      <Transport />
    </div>
  )
}

type Panel = "lyrics" | "queue" | "info"

export function SidePanel({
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
  const t = useT().nowPlaying
  const panel: Panel = picked === "lyrics" && !lyrics ? "queue" : (picked ?? (lyrics ? "lyrics" : "queue"))
  const tabs: { id: Panel; label: string }[] = [
    ...(lyrics ? [{ id: "lyrics" as const, label: t.lyrics }] : []),
    { id: "queue", label: t.upNext },
    { id: "info", label: t.songInfo },
  ]

  return (
    <section className={cn("flex min-h-0 flex-1 flex-col", className)}>
      <div
        role="tablist"
        className="np-hide np-hide-mouse flex shrink-0 gap-0.5 self-start rounded-full bg-white/8 p-1 text-[0.8rem] font-bold"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={panel === t.id}
            onClick={() => setPicked(t.id)}
            className={cn(
              "rounded-full px-4 py-1.5 transition-colors",
              panel === t.id ? "bg-white/16 text-foreground" : "text-white/55 hover:text-foreground"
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

export function QueueList({ limit }: { limit?: number }) {
  const { queue, queueIndex, autoplayed, repeat, station, jumpTo, removeFromQueue, moveInQueue } = usePlayer()
  const autoplay = autoplaySetting.useValue()
  const t = useT().nowPlaying
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dropAt, setDropAt] = useState<number | null>(null)
  // Queue as it was when the drag started; indices mean something else after the queue changes
  const dragQueue = useRef<Track[] | null>(null)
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
  // 자동 재생으로 붙은 곡이 시작하는 자리에 "자동 재생" 줄을 넣어요
  const autoplayStart = upcoming.findIndex(({ track }) => autoplayed.has(track.id))

  if (repeat === "one" && !station) {
    return <p className="py-2 text-sm text-muted-foreground">{t.repeatOne}</p>
  }

  if (upcoming.length === 0 && station) {
    return (
      <p className="py-2 text-sm text-muted-foreground">
        {station.isLive ? t.liveNoQueue : t.radioPicks}
      </p>
    )
  }

  if (upcoming.length === 0 && autoplay && queueIndex >= 0) {
    return <p className="py-2 text-sm text-muted-foreground">{t.autoplayNext}</p>
  }

  if (upcoming.length === 0) {
    return (
      <p className="py-2 text-sm leading-relaxed text-muted-foreground">
        {t.queueEmpty}
        <br />
        {t.queueHint}
      </p>
    )
  }

  const endDrag = () => {
    setDragFrom(null)
    setDropAt(null)
  }

  return (
    <ol className="-mx-2 flex flex-col">
      {upcoming.map(({ track, at }, i) => {
        // 지금 곡 뒤에 있는 곡만 빼거나 옮길 수 있어요 (전체 반복으로 다시 보이는 앞쪽 곡은 그대로)
        const editable = !limit && at > queueIndex
        const dropping = dragFrom !== null && dropAt === at && dragFrom !== at
        return (
          <Fragment key={at}>
            {i === autoplayStart && (
              <li className={cn("px-2 pb-1 text-xs font-bold text-muted-foreground", i > 0 && "pt-4")}>
                {t.autoplaySimilar}
              </li>
            )}
            <li
              draggable={editable}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move"
                dragQueue.current = queue
                setDragFrom(at)
              }}
              onDragOver={(e) => {
                if (dragFrom === null || !editable) return
                e.preventDefault()
                setDropAt(at)
              }}
              onDrop={(e) => {
                e.preventDefault()
                const before = dragQueue.current
                const unchanged =
                  before !== null && before.length === queue.length && before.every((item, i) => item.id === queue[i]?.id)
                if (dragFrom !== null && unchanged) moveInQueue(dragFrom, at)
                endDrag()
              }}
              onDragEnd={endDrag}
              className={cn(
                "group relative flex items-center rounded-lg hover:bg-foreground/8",
                editable && "cursor-grab active:cursor-grabbing",
                dragFrom === at && "opacity-40",
                // 놓을 자리를 선으로 보여줘요. 아래로 옮기면 그 곡 뒤, 위로 옮기면 그 곡 앞에 들어가요
                dropping &&
                  "after:absolute after:inset-x-2 after:h-0.5 after:rounded-full after:bg-foreground",
                dropping && (dragFrom < at ? "after:-bottom-px" : "after:-top-px")
              )}
            >
              <button
                type="button"
                onClick={() => jumpTo(at)}
                className="flex min-w-0 flex-1 items-center gap-3 p-2 text-left"
              >
                <CoverArt hue={track.coverHue} src={track.coverUrl} className="size-11" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{track.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{track.artistName}</span>
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">{formatDuration(track.durationSec)}</span>
              </button>
              {editable && (
                <button
                  type="button"
                  onClick={() => removeFromQueue(at)}
                  aria-label={t.removeFromQueue(track.title)}
                  title={t.removeFromQueueShort}
                  className="mr-1 grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-foreground/10 hover:text-foreground focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                >
                  <X className="size-4" />
                </button>
              )}
            </li>
          </Fragment>
        )
      })}
    </ol>
  )
}

function TrackDetails({ track, onNavigate }: { track: Track; onNavigate: () => void }) {
  const t = useT().nowPlaying
  const locale = useLocale()
  const rows = [
    { label: t.album, value: track.albumName },
    { label: t.genre, value: track.genre },
    { label: t.releaseDate, value: track.releaseDate ? formatReleaseDate(track.releaseDate, locale) : undefined },
    { label: t.duration, value: track.durationSec ? formatDuration(track.durationSec) : undefined },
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
          {t.viewAlbum}
        </Link>
      )}
    </div>
  )
}
