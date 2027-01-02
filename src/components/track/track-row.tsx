"use client"

import { useEffect, useRef, type PointerEvent, type ReactNode } from "react"

import { CoverArt } from "@/components/cover-art"
import { IntentLink } from "@/components/intent-link"
import { usePlayer } from "@/components/player/player-context"
import { albumHref, artistHref, formatDuration } from "@/lib/format"
import { useT } from "@/lib/i18n/locale"
import { isPlayable, type Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { isActiveTrackRow } from "./is-active-track-row"
import { PlayOverlay } from "./play-overlay"
import { TrackMenu } from "./track-menu"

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
  /** Row index distinguishes duplicate songs in a playlist. */
  position?: number
  rank?: number
  /** Album track number replaces the cover. */
  number?: number
  showAlbum?: boolean
  highlight?: boolean
  handle?: ReactNode
  dragging?: boolean
  onRemoveFromPlaylist?: () => void
  selection?: Selection
}) {
  const player = usePlayer()
  const { isPlaying, loading, play, prepare } = player
  const t = useT()
  const { startPrepare, cancelPrepare, prepareOnPress } = useTrackPreparation(track, prepare)

  if (selection) return <TrackSelectionRow track={track} showAlbum={showAlbum} selection={selection} />

  const active = isActiveTrackRow(track, queue, position, player)
  const label = t.track.rowLabel(
    track.artistName,
    track.title,
    active && loading ? t.player.loading : active && isPlaying ? t.player.pause : t.player.play
  )

  const playEvents = {
    onClick: () => play(track, queue, position),
    onPointerDown: prepareOnPress,
  }

  return (
    <li
      onPointerEnter={startPrepare}
      onPointerLeave={cancelPrepare}
      onFocus={startPrepare}
      className={cn(
        "group/track flex w-full select-none items-center gap-3.5 rounded-2xl px-2 py-2 transition-colors hover:bg-muted/60",
        (active || highlight) && "bg-muted/60",
        !isPlayable(track) && "opacity-50",
        dragging && "relative z-10 bg-popover shadow-lg ring-1 ring-border"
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
          {...playEvents}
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
          {...playEvents}
          aria-label={label}
          className="shrink-0 rounded-xl"
        >
          <CoverArt hue={track.coverHue} src={track.coverUrl} className="size-12 rounded-xl">
            <PlayOverlay active={active} playing={isPlaying} loading={loading} />
          </CoverArt>
        </button>
      )}

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <button
            type="button"
            {...playEvents}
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

const HOVER_PREPARE_MS = 150

function useTrackPreparation(track: Track, prepare: (track: Track) => void) {
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelPrepare = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    hoverTimer.current = null
  }
  const startPrepare = () => {
    cancelPrepare()
    hoverTimer.current = setTimeout(() => prepare(track), HOVER_PREPARE_MS)
  }
  const prepareOnPress = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    cancelPrepare()
    prepare(track)
  }
  useEffect(() => cancelPrepare, [])

  return { startPrepare, cancelPrepare, prepareOnPress }
}

type Selection = { checked: boolean; onToggle: () => void }

function TrackSelectionRow({
  track,
  showAlbum,
  selection,
}: {
  track: Track
  showAlbum: boolean
  selection: Selection
}) {
  const playable = isPlayable(track)
  return (
    <li
      className={cn(
        "w-full select-none rounded-2xl transition-colors",
        selection.checked && "bg-muted/60",
        playable ? "hover:bg-muted/60" : "opacity-50"
      )}
    >
      <label className={cn("flex items-center gap-3.5 px-2 py-2", playable && "cursor-pointer")}>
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
        <CoverArt hue={track.coverHue} src={track.coverUrl} className="size-12 rounded-xl" />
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
