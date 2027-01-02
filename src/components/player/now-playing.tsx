"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"

import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"
import { EdgeGlow } from "./glass/edge-glow"
import { FullscreenButton } from "./glass/fullscreen-button"
import { GlassButton } from "./glass/glass-button"
import glass from "./glass/glass.module.css"
import { useKeepAwake } from "./glass/keep-awake"
import { Panel } from "./glass/panel"
import { NOW_PLAYING_MENU_ATTR } from "./glass/panel-controls"
import { VolumePill } from "./glass/volume-pill"
import { isBlackMode, useNowPlayingMode } from "./now-playing-mode"
import { usePlayer } from "./player-context"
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
import { ClockLayout } from "./modes/clock"
import { CoverField, CoverLayout } from "./modes/cover"
import { FloatLayout } from "./modes/float"
import { MessagesLayout } from "./modes/messages"
import { WordsLayout } from "./modes/words"
import { Snowfall } from "./snowfall"

const IDLE_MS = 3200

/** True when the mouse and keyboard have been still for a while */
function useIdle(): boolean {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    let timer = 0
    const wake = () => {
      setIdle(false)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), IDLE_MS)
    }
    wake()
    const events = ["pointermove", "pointerdown", "keydown"] as const
    events.forEach((name) => window.addEventListener(name, wake))
    return () => {
      window.clearTimeout(timer)
      events.forEach((name) => window.removeEventListener(name, wake))
    }
  }, [])
  return idle
}

/** 재생 바에서 곡을 누르면 열리는 전체 화면. 모드와 설정은 모두 오른쪽 위 설정 창에서 바꿔요 */
export function NowPlaying({ onClose }: { onClose: () => void }) {
  const { current, isPlaying, station } = usePlayer()
  const mode = useNowPlayingMode()
  const black = isBlackMode(mode)
  const t = useT().nowPlaying
  // 라이브 라디오는 곡을 알 수 없어서 가사도 찾지 않아요
  const lyrics = useLyrics(station?.isLive ? null : current)
  const colors = useCoverColors(current)
  const [panelOpen, setPanelOpen] = useState(false)
  const idle = useIdle() && !panelOpen
  useKeepAwake(isPlaying)

  // The song menu can open an album or artist page, which is behind this screen
  const path = usePathname()
  const openedOn = useRef(path)
  useEffect(() => {
    if (path !== openedOn.current) onClose()
  }, [path, onClose])

  // 열려 있는 동안 뒤 페이지가 같이 스크롤되지 않게 막고, Esc로 닫아요
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => {
      // 메뉴 안에서 누른 Esc는 메뉴만 닫아요
      if (e.key !== "Escape" || e.defaultPrevented) return
      if (document.querySelector(`[${NOW_PLAYING_MENU_ATTR}]`)) return
      onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", onKey)
    }
  }, [onClose])

  if (!current) return null
  const modeProps = { track: current, lyrics, playing: isPlaying, onNavigate: onClose, idle }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
      data-titlebar="dark"
      data-panel-open={panelOpen ? "" : undefined}
      className="np-root np-dark fixed inset-0 z-[60] flex animate-in flex-col overflow-hidden bg-background text-foreground select-none duration-300 slide-in-from-bottom"
      style={{ "--np-c1": colors.base } as React.CSSProperties}
    >
      {/* 커버가 바탕이 되는 모드 말고는 움직이는 커버 배경 (항상 켜짐) */}
      {mode === "immersive" ? (
        <CoverBackdrop track={current} />
      ) : mode === "cover" ? (
        <CoverField track={current} colors={colors} playing={isPlaying} />
      ) : black ? null : (
        <MotionBackground
          colors={colors}
          coverUrl={artworkUrl(current.artwork, 900) ?? current.coverUrl}
          playing={isPlaying}
        />
      )}

      {mode !== "cover" && !black && <Snowfall playing={isPlaying} />}
      <EdgeGlow track={current} colors={colors} />

      <div className="relative flex min-h-0 flex-1 flex-col">
        <header
          data-drag
          className={cn(
            glass.scale,
            "desktop-caption-inset desktop-traffic-inset relative z-20 flex shrink-0 items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2 transition-opacity duration-500 md:px-6",
            black && idle && "pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100"
          )}
        >
          <GlassButton icon="caret-down" label={t.close} title={t.closeHint} onClick={onClose} />
          <Panel mode={mode} lyrics={lyrics.lyrics} open={panelOpen} onOpenChange={setPanelOpen} />
        </header>

        {mode === "classic" && <ClassicLayout track={current} lyrics={lyrics} onNavigate={onClose} />}
        {mode === "immersive" && <ImmersiveLayout track={current} lyrics={lyrics} onNavigate={onClose} />}
        {mode === "vinyl" && <VinylLayout track={current} playing={isPlaying} onNavigate={onClose} />}
        {mode === "lyrics" && <LyricsLayout track={current} lyrics={lyrics} onNavigate={onClose} />}
        {mode === "shelf" && <ShelfLayout track={current} onNavigate={onClose} />}
        {mode === "clock" && <ClockLayout {...modeProps} />}
        {mode === "cover" && <CoverLayout {...modeProps} />}
        {mode === "words" && <WordsLayout {...modeProps} />}
        {mode === "float" && <FloatLayout {...modeProps} />}
        {mode === "messages" && <MessagesLayout {...modeProps} />}

        {/* 소리는 컴퓨터에서만 (휴대폰은 기기 버튼으로 조절해요) */}
        {!black && (
          <div className={cn(glass.scale, glass.stack, glass.side, "absolute right-6 bottom-9 z-10 hidden! md:flex!")}>
            <VolumePill />
            <FullscreenButton />
          </div>
        )}
      </div>
    </div>
  )
}
