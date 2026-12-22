"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { LoaderCircle, Maximize2, Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { Button } from "@/components/ui/button"
import { formatDuration } from "@/lib/format"
import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"
import { LiveBadge } from "./live-badge"
import { NowPlaying } from "./now-playing"
import { RepeatButton, ShuffleButton } from "./play-mode-buttons"
import { usePlayer } from "./player-provider"
import { SeekSlider, VolumeSlider } from "./sliders"

/** 화면 하단에 고정된 플레이어. 곡을 처음 재생하면 아래에서 올라와요 */
export function PlayerBar() {
  const {
    current,
    station,
    isPlaying,
    loading,
    position,
    duration,
    volume,
    toggle,
    next,
    prev,
    setVolume,
  } = usePlayer()
  const t = useT().player
  const live = station?.isLive === true
  const [expanded, setExpanded] = useState(false)
  const close = useCallback(() => setExpanded(false), [])
  const barRef = useRef<HTMLDivElement>(null)
  // Volume to restore when unmuting, so unmuting keeps the level chosen before muting
  const volumeBeforeMute = useRef(volume > 0 ? volume : 0.8)
  useEffect(() => {
    if (volume > 0) volumeBeforeMute.current = volume
  }, [volume])

  // Tauri WebView: fixed + backdrop-blur 막대가 첫 재생에 안 그려질 때가 있어요.
  // 창 모드↔전체 화면으로 리사이즈하면 돌아오는 것과 같이, 나타날 때 리플로우로 깨워요.
  const currentId = current?.id
  useLayoutEffect(() => {
    const el = barRef.current
    if (!currentId || !el) return
    void el.offsetHeight
  }, [currentId])

  if (!current) return <PlayerNotice />

  return (
    <>
      <PlayerNotice />
      {/* 플레이어 높이만큼 페이지 아래에 자리를 만들어서 마지막 내용이 가리지 않게 해요 */}
      <div className="h-[var(--player-h)]" aria-hidden />
      {/*
        휴대폰: 아래 탭 바로 위에 붙은 막대.
        컴퓨터: 왼쪽 메뉴(15rem) 오른쪽 본문 위에 둥글게 떠 있는 막대.
      */}
      <div
        ref={barRef}
        data-player-bar
        className="fixed inset-x-0 bottom-[var(--tabbar-h)] z-40 border-t bg-card/95 backdrop-blur-xl md:bottom-4 md:left-[calc(15rem+1.25rem)] md:right-5 md:overflow-hidden md:rounded-2xl md:border md:shadow-2xl md:shadow-black/30"
      >
        <div className="grid h-20 grid-cols-[1fr_auto] items-center gap-4 px-4 md:h-[4.75rem] md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] md:px-3">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="flex min-w-0 items-center gap-3 rounded-lg text-left"
            title={t.openNowPlaying}
          >
            <CoverArt hue={current.coverHue} src={current.coverUrl} className="size-12 rounded-lg shadow-sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{current.title}</p>
              <p className="truncate text-xs text-muted-foreground">{current.artistName}</p>
            </div>
          </button>

          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1">
              {/* 셔플·반복은 넓은 화면에서만. 휴대폰은 재생 화면에서 바꿔요 */}
              <ShuffleButton className="mr-1 hidden size-8 md:grid" />
              <Button
                variant="ghost"
                size="icon"
                onClick={prev}
                disabled={live}
                aria-label={t.previous}
                className="hidden sm:inline-flex"
              >
                <SkipBack className="fill-current" />
              </Button>
              <Button
                size="icon-lg"
                className="rounded-full bg-foreground text-background hover:bg-foreground/85"
                onClick={toggle}
                aria-label={loading ? t.loading : isPlaying ? t.pause : t.play}
              >
                {loading ? (
                  <LoaderCircle className="animate-spin" />
                ) : isPlaying ? (
                  <Pause className="fill-current" />
                ) : (
                  <Play className="translate-x-px fill-current" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={next}
                disabled={live}
                aria-label={t.next}
                className="hidden sm:inline-flex"
              >
                <SkipForward className="fill-current" />
              </Button>
              <RepeatButton className="ml-1 hidden size-8 md:grid" />
            </div>
            {live ? (
              <LiveBadge className="hidden md:inline-flex" />
            ) : (
              <div className="hidden w-full items-center gap-2 md:flex">
                <span className="w-10 text-right text-[11px] text-muted-foreground tabular-nums">
                  {formatDuration(position)}
                </span>
                <SeekSlider />
                <span className="w-10 text-[11px] text-muted-foreground tabular-nums">
                  -{formatDuration(Math.max(0, duration - position))}
                </span>
              </div>
            )}
          </div>

          <div className="hidden items-center justify-end gap-2 md:flex">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setVolume(volume > 0 ? 0 : volumeBeforeMute.current)}
              aria-label={volume > 0 ? t.mute : t.unmute}
            >
              {volume > 0 ? <Volume2 /> : <VolumeX />}
            </Button>
            <VolumeSlider className="w-28" />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setExpanded(true)}
              aria-label={t.openNowPlaying}
              title={t.expand}
            >
              <Maximize2 />
            </Button>
          </div>
        </div>

        <div className={cn("absolute inset-x-0 top-0 h-0.5 bg-muted md:hidden", live && "hidden")}>
          <div
            className="h-full bg-primary"
            style={{ width: `${duration > 0 ? (position / duration) * 100 : 0}%` }}
          />
        </div>
      </div>
      {/* 재생 바는 backdrop-blur 때문에 안쪽 fixed 요소의 기준이 되어서, 전체 화면은 바깥에 둬요 */}
      {expanded && <NowPlaying onClose={close} />}
    </>
  )
}

/** 재생할 수 없을 때 잠깐 뜨는 안내 (Apple Music 연결 준비 중 등) */
function PlayerNotice() {
  const { notice, dismissNotice } = usePlayer()
  if (!notice) return null
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[calc(var(--tabbar-h)+var(--player-h)+0.75rem)] z-50 flex justify-center px-4"
    >
      <button
        type="button"
        onClick={dismissNotice}
        className="animate-in rounded-full bg-foreground px-4 py-2.5 text-sm font-semibold text-background shadow-xl duration-200 fade-in slide-in-from-bottom-2"
      >
        {notice}
      </button>
    </div>
  )
}

