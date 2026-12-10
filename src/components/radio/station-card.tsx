"use client"

import { FeaturedCardBody, featuredCardClass } from "@/components/collection/collection-card"
import { CoverArt } from "@/components/cover-art"
import { usePlayer } from "@/components/player/player-provider"
import { PlayOverlay } from "@/components/track/play-overlay"
import type { Station } from "@/lib/types"
import { cn } from "@/lib/utils"

/** 라디오 스테이션 카드. 누르면 바로 틀고, 틀고 있는 스테이션이면 일시정지/재생을 바꿔요 */
export function StationCard({ station }: { station: Station }) {
  const { station: playing, isPlaying, loading, playStation } = usePlayer()
  const active = playing?.id === station.id

  return (
    <button
      type="button"
      onClick={() => playStation(station)}
      aria-label={`${station.name} 라디오 ${active && isPlaying ? "일시정지" : "재생"}`}
      className="group/track flex min-w-0 flex-col gap-2 text-left"
    >
      <CoverArt hue={station.coverHue} src={station.coverUrl} className="w-full rounded-lg shadow-sm">
        <PlayOverlay active={active} playing={isPlaying} loading={loading} size="lg" />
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

/** 홈 맨 위 추천 줄에 스테이션이 오면 쓰는 큰 카드 (앨범·플레이리스트 큰 카드와 같은 모양) */
export function FeaturedStationCard({ station, className }: { station: Station; className?: string }) {
  const { station: playing, isPlaying, loading, playStation } = usePlayer()
  const active = playing?.id === station.id

  return (
    <button
      type="button"
      onClick={() => playStation(station)}
      aria-label={`${station.name} 라디오 ${active && isPlaying ? "일시정지" : "재생"}`}
      className={cn(featuredCardClass, "group/track w-full", className)}
    >
      <FeaturedCardBody
        coverHue={station.coverHue}
        coverUrl={station.coverUrl}
        caption={station.isLive ? "라이브 라디오" : "라디오"}
        title={station.name}
      >
        <PlayOverlay active={active} playing={isPlaying} loading={loading} size="lg" />
      </FeaturedCardBody>
    </button>
  )
}
