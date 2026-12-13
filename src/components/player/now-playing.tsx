"use client"

import { useEffect } from "react"
import { ChevronDown } from "lucide-react"

import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"
import { NOW_PLAYING_MENU_ATTR, NowPlayingMenu } from "./now-playing-menu"
import { useNowPlayingMode } from "./now-playing-mode"
import { usePlayer } from "./player-provider"
import { useCoverColors } from "./use-cover-colors"
import { useLyrics } from "./use-lyrics"
import { artworkUrl } from "@/lib/apple/convert"
import { MotionBackground } from "./motion-background"
import {
  ClassicLayout,
  CoverBackdrop,
  ImmersiveLayout,
  LyricsLayout,
  ShelfLayout,
  VinylLayout,
} from "./now-playing-layouts"
import { CassetteLayout } from "./modes/cassette"
import { ClockLayout } from "./modes/clock"
import { KaraokeLayout } from "./modes/karaoke"
import { PosterLayout } from "./modes/poster"
import { PulseLayout } from "./modes/pulse"

/** 재생 바에서 곡을 누르면 열리는 전체 화면. 왼쪽 위 메뉴에서 모드와 가사 싱크를 바꿔요 */
export function NowPlaying({ onClose }: { onClose: () => void }) {
  const { current, isPlaying, station } = usePlayer()
  const mode = useNowPlayingMode()
  const t = useT().nowPlaying
  // 라이브 라디오는 곡을 알 수 없어서 가사도 찾지 않아요
  const lyrics = useLyrics(station?.isLive ? null : current)
  const colors = useCoverColors(current)

  // 열려 있는 동안 뒤 페이지가 같이 스크롤되지 않게 막고, Esc로 닫아요
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => {
      // 메뉴 안에서 누른 Esc는 메뉴만 닫아요
      if (e.key !== "Escape" || e.defaultPrevented) return
      if (e.target instanceof Element && e.target.closest(`[${NOW_PLAYING_MENU_ATTR}]`)) return
      onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", onKey)
    }
  }, [onClose])

  if (!current) return null
  const modeProps = { track: current, lyrics, playing: isPlaying, onNavigate: onClose }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
      data-titlebar="dark"
      className="np-root np-dark fixed inset-0 z-[60] flex animate-in flex-col overflow-hidden bg-background text-foreground duration-300 slide-in-from-bottom"
      style={{ "--np-c1": colors.base } as React.CSSProperties}
    >
      {/* 몰입 모드는 커버 페이드 바탕, 나머지는 움직이는 커버 배경 (항상 켜짐) */}
      {mode === "immersive" ? (
        <CoverBackdrop track={current} />
      ) : (
        <MotionBackground
          colors={colors}
          coverUrl={artworkUrl(current.artwork, 900) ?? current.coverUrl}
          playing={isPlaying}
          trackKey={current.id}
        />
      )}

      <div className="relative flex min-h-0 flex-1 flex-col">
        <header
          data-drag
          className="desktop-traffic-inset flex shrink-0 items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 md:gap-3 md:px-5"
        >
          <button
            type="button"
            onClick={onClose}
            className={cn(
              "grid size-10 place-items-center rounded-full hover:bg-foreground/10",
              mode === "immersive" && "bg-black/30 backdrop-blur-md"
            )}
            aria-label={t.close}
            title={t.closeHint}
          >
            <ChevronDown className="size-6" />
          </button>
          <NowPlayingMenu
            mode={mode}
            syncedLyrics={lyrics.lyrics?.synced === true}
            onClose={onClose}
            className={mode === "immersive" ? "bg-black/30 backdrop-blur-md" : undefined}
          />
        </header>

        {mode === "classic" && <ClassicLayout track={current} lyrics={lyrics} onNavigate={onClose} />}
        {mode === "immersive" && <ImmersiveLayout track={current} lyrics={lyrics} onNavigate={onClose} />}
        {mode === "vinyl" && <VinylLayout track={current} playing={isPlaying} onNavigate={onClose} />}
        {mode === "lyrics" && <LyricsLayout track={current} lyrics={lyrics} onNavigate={onClose} />}
        {mode === "shelf" && <ShelfLayout track={current} onNavigate={onClose} />}
        {mode === "cassette" && <CassetteLayout {...modeProps} />}
        {mode === "karaoke" && <KaraokeLayout {...modeProps} />}
        {mode === "pulse" && <PulseLayout {...modeProps} />}
        {mode === "poster" && <PosterLayout {...modeProps} />}
        {mode === "clock" && <ClockLayout {...modeProps} />}
      </div>
    </div>
  )
}
