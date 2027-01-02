"use client"

import { FeaturedCardBody, featuredCardClass } from "@/components/collection/collection-card"
import { CoverArt } from "@/components/cover-art"
import { usePlayer } from "@/components/player/player-context"
import { PlayOverlay } from "@/components/track/play-overlay"
import { useT } from "@/lib/i18n/locale"
import type { Station } from "@/lib/types"
import { cn } from "@/lib/utils"

function useStationPlayback(station: Station) {
  const { station: playing, isPlaying, loading, playStation } = usePlayer()
  const t = useT()
  const active = playing?.id === station.id
  const action = active && isPlaying ? t.player.pause : t.player.play

  return {
    buttonProps: {
      onClick: () => playStation(station),
      "aria-label": t.radio.stationLabel(station.name, action),
    },
    overlayProps: { active, playing: isPlaying, loading },
    caption: station.isLive ? t.radio.live : t.radio.title,
  }
}

export function StationCard({ station }: { station: Station }) {
  const { buttonProps, overlayProps } = useStationPlayback(station)

  return (
    <button type="button" {...buttonProps} className="group/track flex min-w-0 flex-col gap-2 text-left">
      <CoverArt hue={station.coverHue} src={station.coverUrl} className="w-full rounded-2xl shadow-md shadow-black/10">
        <PlayOverlay {...overlayProps} size="lg" />
      </CoverArt>
      <span className="min-w-0">
        <span className="flex items-center gap-1.5">
          {station.isLive && (
            <span className="shrink-0 text-[10px] font-bold tracking-wide text-red-500">LIVE</span>
          )}
          <span className="truncate text-sm font-semibold">{station.name}</span>
        </span>
        {station.tagline && (
          <span className="block truncate text-xs text-muted-foreground">{station.tagline}</span>
        )}
      </span>
    </button>
  )
}

export function FeaturedStationCard({ station, wide = false }: { station: Station; wide?: boolean }) {
  const { buttonProps, overlayProps, caption } = useStationPlayback(station)

  return (
    <button
      type="button"
      {...buttonProps}
      data-wide={wide ? "" : undefined}
      className={cn(featuredCardClass, "group/track w-full")}
    >
      <FeaturedCardBody
        coverHue={station.coverHue}
        coverUrl={station.coverUrl}
        caption={caption}
        title={station.name}
      >
        <PlayOverlay {...overlayProps} size="lg" />
      </FeaturedCardBody>
    </button>
  )
}
