"use client"

import { type CSSProperties, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react"
import { LoaderCircle } from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { formatDuration } from "@/lib/format"
import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"
import { GlassButton } from "./glass/glass-button"
import glass from "./glass/glass.module.css"
import { coverTones } from "./glass/tones"
import { SeekLine, Transport } from "./glass/transport"
import { VolumePill } from "./glass/volume-pill"
import { LiveBadge } from "./live-badge"
import { NowPlaying } from "./now-playing"
import { usePlaybackPosition, usePlayer } from "./player-context"
import styles from "./player-bar.module.css"
import { useCoverColors } from "./use-cover-colors"

/** 화면 하단에 떠 있는 플레이어. 재생 화면과 같은 둥근 유리 버튼을 써요 */
export function PlayerBar() {
  const { current, station } = usePlayer()
  const t = useT().player
  const live = station?.isLive === true
  const [expanded, setExpanded] = useState(false)
  const open = () => setExpanded(true)
  const close = useCallback(() => setExpanded(false), [])
  const barRef = useRef<HTMLDivElement>(null)
  const colors = useCoverColors(current)
  const songColor = useMemo(() => coverTones(colors).strong, [colors])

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
      <div ref={barRef} data-player-bar className={cn(glass.scale, glass.page, styles.bar)}>
        <div className={styles.song} style={{ "--np-c1": songColor } as CSSProperties}>
          {/* Covers the whole capsule, so only the seek line on top of it does something else */}
          <button type="button" onClick={open} aria-label={t.openNowPlaying} title={t.openNowPlaying} className={styles.open} />
          <CoverArt hue={current.coverHue} src={current.coverUrl} className={styles.cover} />
          <div className={styles.text}>
            <div className={styles.names}>
              <b>{current.title}</b>
              <span>{current.artistName}</span>
              {live ? <LiveBadge className="ml-auto hidden md:inline-flex" /> : <TimeLeft />}
            </div>
            {!live && <SeekLine times={false} className={styles.seek} />}
          </div>
          <PhonePlayButton live={live} />
        </div>

        <div className={styles.transport}>
          <Transport />
        </div>

        <div className={styles.sound}>
          <VolumePill horizontal className={styles.volume} />
          <GlassButton icon="arrows-out-simple" label={t.openNowPlaying} title={t.expand} onClick={open} />
        </div>
      </div>
      {/* 재생 바는 화면에 고정된 요소의 기준이 될 수 있어서, 전체 화면은 바깥에 둬요 */}
      {expanded && <NowPlaying onClose={close} />}
    </>
  )
}

/** Kept apart, so the bar is not redrawn every second */
function TimeLeft() {
  const { duration } = usePlayer()
  const left = Math.max(0, duration - usePlaybackPosition())
  return <time className={styles.left}>-{formatDuration(left)}</time>
}

/** Phones only have room for one button. The ring around it is the place in the song */
function PhonePlayButton({ live }: { live: boolean }) {
  const { isPlaying, loading, duration, toggle } = usePlayer()
  const position = usePlaybackPosition()
  const t = useT().player
  const at = !live && duration > 0 ? Math.min(1, position / duration) : 0
  return (
    <div className={styles.phonePlay} style={{ "--at": at } as CSSProperties}>
      {loading ? (
        <GlassButton label={t.loading} onClick={toggle}>
          <LoaderCircle className="animate-spin" />
        </GlassButton>
      ) : (
        <GlassButton icon={isPlaying ? "pause" : "play"} label={isPlaying ? t.pause : t.play} onClick={toggle} />
      )}
    </div>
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
