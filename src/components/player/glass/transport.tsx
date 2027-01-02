"use client"

import type { CSSProperties } from "react"
import { LoaderCircle } from "lucide-react"

import { formatDuration } from "@/lib/format"
import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"
import { LiveBadge } from "../live-badge"
import { usePlaybackPosition, usePlayer } from "../player-context"
import { GlassButton } from "./glass-button"
import styles from "./glass.module.css"

/** Shuffle, previous, play, next, repeat */
export function Transport({ vertical = false }: { vertical?: boolean }) {
  const { station, isPlaying, loading, shuffle, repeat, toggle, next, prev, toggleShuffle, cycleRepeat } = usePlayer()
  const t = useT().player
  const live = station?.isLive === true

  return (
    <div className={vertical ? styles.stack : styles.row}>
      <GlassButton
        icon="shuffle"
        label={shuffle ? t.shuffleOff : t.shuffleOn}
        on={shuffle}
        disabled={station !== null}
        onClick={toggleShuffle}
      />
      <GlassButton icon="rewind" label={t.previous} disabled={live} onClick={prev} />
      {loading ? (
        <GlassButton big label={t.loading} onClick={toggle}>
          <LoaderCircle className="animate-spin" />
        </GlassButton>
      ) : (
        <GlassButton big icon={isPlaying ? "pause" : "play"} label={isPlaying ? t.pause : t.play} onClick={toggle} />
      )}
      <GlassButton icon="fast-forward" label={t.next} disabled={live} onClick={next} />
      <GlassButton
        icon={repeat === "one" ? "repeat-once" : "repeat"}
        label={`${t.repeat[repeat]} (${t.repeatHint})`}
        on={repeat !== "off"}
        disabled={station !== null}
        onClick={cycleRepeat}
      />
    </div>
  )
}

/** Thin line with the place in the song. Redrawn once a second, so keep it small */
export function SeekLine({ className, times = true }: { className?: string; times?: boolean }) {
  const { station, duration, seek } = usePlayer()
  const position = usePlaybackPosition()
  const t = useT().player
  if (station?.isLive) return <LiveBadge className="self-center" />
  const at = duration > 0 ? Math.min(1, position / duration) : 0

  return (
    <div className={cn("flex items-center gap-3 text-xs font-semibold text-white/65 tabular-nums", className)}>
      {times && <span className="w-9 text-right">{formatDuration(position)}</span>}
      <div className={styles.seek} style={{ "--at": at } as CSSProperties}>
        <i aria-hidden />
        <input
          type="range"
          min={0}
          max={Math.max(1, Math.round(duration))}
          value={Math.round(position)}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label={t.position}
          aria-valuetext={formatDuration(position)}
          className={styles.input}
        />
      </div>
      {times && <span className="w-9">-{formatDuration(Math.max(0, duration - position))}</span>}
    </div>
  )
}
