"use client"

import { CoverArt } from "@/components/cover-art"
import { IntentLink } from "@/components/intent-link"
import { usePlayer } from "@/components/player/player-context"
import { isActiveTrackRow } from "@/components/track/is-active-track-row"
import { PlayOverlay } from "@/components/track/play-overlay"
import { TrackMenu } from "@/components/track/track-menu"
import { artistHref } from "@/lib/format"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"

/** The first three songs of the chart, with large covers */
export function ChartPodium({ tracks }: { tracks: Track[] }) {
  return (
    <ol className="grid grid-cols-3 gap-3 md:gap-5">
      {tracks.slice(0, 3).map((track, i) => (
        <PodiumCard key={track.id} track={track} queue={tracks} rank={i + 1} />
      ))}
    </ol>
  )
}

function PodiumCard({ track, queue, rank }: { track: Track; queue: Track[]; rank: number }) {
  const player = usePlayer()
  const { isPlaying, loading, play, prepare } = player
  const t = useT()
  const active = isActiveTrackRow(track, queue, undefined, player)
  const action = active && loading ? t.player.loading : active && isPlaying ? t.player.pause : t.player.play
  return (
    <li className="group/track flex min-w-0 flex-col gap-3">
      <button
        type="button"
        onClick={() => play(track, queue)}
        onPointerDown={(event) => event.button === 0 && prepare(track)}
        aria-label={t.track.rowLabel(track.artistName, track.title, action)}
        className="relative rounded-3xl"
      >
        <CoverArt hue={track.coverHue} src={track.coverUrl} className="w-full rounded-3xl shadow-xl shadow-black/20">
          <PlayOverlay active={active} playing={isPlaying} loading={loading} size="lg" />
        </CoverArt>
      </button>
      <div className="flex items-center gap-3 px-1">
        <span className="text-3xl font-extrabold tracking-tighter tabular-nums md:text-5xl">{rank}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold md:text-base">{track.title}</span>
          <IntentLink
            href={artistHref(track)}
            className="block truncate text-xs text-muted-foreground hover:text-foreground hover:underline md:text-sm"
          >
            {track.artistName}
          </IntentLink>
        </span>
        <TrackMenu
          track={track}
          className="grid opacity-100 md:opacity-0 md:group-hover/track:opacity-100 md:focus-visible:opacity-100 md:data-[popup-open]:opacity-100 [@media(hover:none)]:opacity-100"
        />
      </div>
    </li>
  )
}
