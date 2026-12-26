"use client"

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react"

import { CoverArt } from "@/components/cover-art"
import { IntentLink } from "@/components/intent-link"
import { usePlayer } from "@/components/player/player-provider"
import { albumHref, artistHref, formatDuration } from "@/lib/format"
import { useT } from "@/lib/i18n/locale"
import { isPlayable, type Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { PlayOverlay } from "./play-overlay"
import { TrackMenu } from "./track-menu"

/** 이만큼 마우스를 올려 두면 미리 준비해요 */
const HOVER_PREPARE_MS = 150

export function ExplicitBadge({ className }: { className?: string }) {
  const t = useT().track
  return (
    <span
      title={t.explicitTitle}
      className={cn(
        "inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] bg-muted-foreground/25 text-[9px] font-bold text-muted-foreground",
        className
      )}
    >
      <span aria-hidden="true">E</span>
      <span className="sr-only">{t.explicit}</span>
    </span>
  )
}

/**
 * 곡 목록의 한 줄. 커버(또는 번호)를 누르면 이 목록 순서대로 재생해요.
 * 앨범 안에서는 커버 대신 트랙 번호를 보여줘요 (number).
 */
export function TrackRow({
  track,
  queue,
  rank,
  number,
  showAlbum = true,
  highlight = false,
  position,
  handle,
  dragging = false,
  onRemoveFromPlaylist,
  selection,
}: {
  track: Track
  queue: Track[]
  /** queue 안에서 이 줄의 자리. 같은 곡이 두 번 들어갈 수 있는 목록(플레이리스트·보관함)에서 넣어요 */
  position?: number
  rank?: number
  /** 앨범 트랙 번호. 있으면 커버 대신 번호를 보여줘요 */
  number?: number
  /** 넓은 화면에서 앨범 이름 칸 */
  showAlbum?: boolean
  /** 링크로 들어온 곡을 눈에 띄게 */
  highlight?: boolean
  /** 내 플레이리스트에서 순서를 바꾸는 손잡이 (줄 맨 앞) */
  handle?: ReactNode
  /** 끌어서 옮기는 중인 줄 */
  dragging?: boolean
  /** 내 플레이리스트에서만: ⋯ 메뉴의 "이 플레이리스트에서 빼기" */
  onRemoveFromPlaylist?: () => void
  /** 곡 고르기 모드: 줄 전체가 체크박스가 되고, 재생·링크·⋯ 메뉴는 없어요 */
  selection?: { checked: boolean; onToggle: () => void }
}) {
  const { current, isPlaying, loading, play, prepare, queue: playing, queueIndex, shuffle } = usePlayer()
  const t = useT()
  // 마우스를 잠깐 올려 두면 곡을 미리 준비해요. 목록을 훑고 지나갈 때마다 Apple에 묻지 않게 조금 기다려요
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const startPrepare = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => prepare(track), HOVER_PREPARE_MS)
  }
  const cancelPrepare = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    hoverTimer.current = null
  }
  const prepareOnPress = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    cancelPrepare()
    prepare(track)
  }
  useEffect(() => cancelPrepare, [])
  // 같은 곡이 목록에 두 번 있으면 지금 틀고 있는 자리만 강조해요.
  // 재생 목록 자리가 이 목록과 안 맞으면(다른 목록에서 틀었거나, 섞기·다음에 재생으로 바뀌었으면) 예전처럼 곡으로만 봐요
  const active =
    current?.id === track.id &&
    (position === undefined ||
      queueIndex === position ||
      shuffle ||
      playing[queueIndex]?.id !== track.id ||
      playing.length !== queue.length ||
      !queue.some((t, i) => i !== position && t.id === track.id))
  const label = t.track.rowLabel(
    track.artistName,
    track.title,
    active && loading ? t.player.loading : active && isPlaying ? t.player.pause : t.player.play
  )

  if (selection) {
    const playable = isPlayable(track)
    return (
      <li
        className={cn(
          "w-full select-none rounded-lg transition-colors",
          selection.checked && "bg-muted/60",
          playable ? "hover:bg-muted/60" : "opacity-50"
        )}
      >
        <label className={cn("flex items-center gap-3 px-2 py-2", playable && "cursor-pointer")}>
          <input
            type="checkbox"
            checked={selection.checked}
            disabled={!playable}
            onChange={selection.onToggle}
            // Keyboard focus must not end up behind the bottom bars
            onFocus={(e) => {
              if (e.target.matches(":focus-visible")) e.target.scrollIntoView({ block: "nearest" })
            }}
            aria-label={track.title}
            className="size-[1.125rem] shrink-0 scroll-mb-[calc(var(--tabbar-h)+var(--player-h)+5rem)] accent-primary"
          />
          <CoverArt hue={track.coverHue} src={track.coverUrl} className="size-11" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold">{track.title}</span>
              {track.explicit && <ExplicitBadge />}
            </span>
            <span className="block truncate text-xs text-muted-foreground">{track.artistName}</span>
          </span>
          {showAlbum && track.albumName && (
            <span className="hidden w-[30%] shrink-0 truncate text-xs text-muted-foreground lg:block">
              {track.albumName}
            </span>
          )}
          <span className="w-12 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
            {formatDuration(track.durationSec)}
          </span>
          {/* Holds the place of the ⋯ button so the columns don't move */}
          <span className="-ml-1 size-8 shrink-0" aria-hidden />
        </label>
      </li>
    )
  }

  return (
    <li
      onPointerEnter={startPrepare}
      onPointerLeave={cancelPrepare}
      onFocus={startPrepare}
      className={cn(
        "group/track flex w-full select-none items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/60",
        (active || highlight) && "bg-muted/60",
        !isPlayable(track) && "opacity-50",
        dragging && "relative z-10 bg-muted shadow-lg ring-1 ring-border"
      )}
    >
      {handle}
      {rank !== undefined && (
        <span
          className={cn(
            "w-7 shrink-0 text-center text-base font-bold tabular-nums",
            rank <= 3 ? "text-foreground" : "text-muted-foreground"
          )}
        >
          {rank}
        </span>
      )}

      {number !== undefined ? (
        <button
          type="button"
          onClick={() => play(track, queue, position)}
          onPointerDown={prepareOnPress}
          aria-label={label}
          className="relative grid size-8 shrink-0 place-items-center rounded-md text-sm text-muted-foreground tabular-nums"
        >
          <span className={cn("group-hover/track:invisible", active && "invisible")}>{number}</span>
          <span className="absolute inset-0 overflow-hidden rounded-md">
            <PlayOverlay active={active} playing={isPlaying} loading={loading} bare />
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => play(track, queue, position)}
          onPointerDown={prepareOnPress}
          aria-label={label}
          className="shrink-0 rounded-md"
        >
          <CoverArt hue={track.coverHue} src={track.coverUrl} className="size-11">
            <PlayOverlay active={active} playing={isPlaying} loading={loading} />
          </CoverArt>
        </button>
      )}

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => play(track, queue, position)}
            onPointerDown={prepareOnPress}
            className={cn("truncate text-left text-sm font-semibold", active && "text-primary")}
          >
            {track.title}
          </button>
          {track.explicit && <ExplicitBadge />}
        </span>
        <IntentLink
          href={artistHref(track)}
          className="block truncate text-xs text-muted-foreground hover:text-foreground hover:underline"
        >
          {track.artistName}
        </IntentLink>
      </span>

      {showAlbum && track.albumName && (
        <IntentLink
          href={albumHref(track)}
          className="hidden w-[30%] shrink-0 truncate text-xs text-muted-foreground hover:text-foreground hover:underline lg:block"
        >
          {track.albumName}
        </IntentLink>
      )}

      <span className="w-12 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
        {formatDuration(track.durationSec)}
      </span>

      <TrackMenu
        track={track}
        onRemoveFromPlaylist={onRemoveFromPlaylist}
        className="-ml-1 md:opacity-0 md:group-hover/track:opacity-100 md:focus-visible:opacity-100 md:data-[popup-open]:opacity-100"
      />
    </li>
  )
}
