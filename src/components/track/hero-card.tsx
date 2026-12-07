"use client"

import Link from "next/link"
import { Pause, Play, Repeat2 } from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { usePlayer } from "@/components/player/player-provider"
import { formatCount } from "@/lib/format"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"

/** 홈 맨 위 "이번 주 1위" 큰 카드. 누르면 랭크 차트를 1위부터 재생해요 */
export function HeroCard({ track, queue, label }: { track: Track; queue: Track[]; label: string }) {
  const { current, isPlaying, play } = usePlayer()
  const active = current?.id === track.id
  const playing = active && isPlaying

  return (
    <section
      aria-label={label}
      className="relative isolate overflow-clip rounded-3xl text-white shadow-xl shadow-black/10"
      style={{
        background: `linear-gradient(150deg, oklch(0.5 0.12 ${track.coverHue}), oklch(0.16 0.03 ${track.coverHue + 40}) 75%)`,
      }}
    >
      {/* 커버를 크게 흐리게 깔아서 곡마다 다른 분위기를 내요 */}
      {track.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- 커버는 R2에서 바로 받아요
        <img
          src={track.coverUrl}
          alt=""
          className="absolute inset-0 -z-10 size-full scale-125 object-cover opacity-45 blur-3xl saturate-150"
        />
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />

      <div className="flex items-end gap-5 p-5 sm:items-center sm:gap-8 sm:p-8">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <span className="w-max rounded-full border border-white/20 bg-black/30 px-3 py-1 text-xs font-bold backdrop-blur">
            🔥 {label}
          </span>
          <Link
            href={`/track/${track.id}`}
            className="line-clamp-2 text-2xl leading-tight font-black tracking-tight break-keep hover:underline sm:text-4xl"
          >
            {track.title}
          </Link>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-white/80">
            <Link href={`/artist/${track.artist.handle}`} className="font-semibold text-white hover:underline">
              {track.artist.name}
            </Link>
            <span className="flex items-center gap-1">
              <Repeat2 className="size-3.5" aria-hidden />
              루프 {formatCount(track.stats.loops)}
            </span>
          </p>
          <button
            type="button"
            onClick={() => play(track, queue)}
            className={cn(
              "mt-1 inline-flex h-11 w-max items-center gap-2 rounded-full bg-primary pr-5 pl-4 text-sm font-bold text-primary-foreground shadow-lg shadow-black/30 transition-transform hover:scale-[1.03] active:scale-95"
            )}
          >
            {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
            {playing ? "일시정지" : "지금 듣기"}
          </button>
        </div>

        <Link href={`/track/${track.id}`} className="shrink-0" tabIndex={-1} aria-hidden>
          <CoverArt
            hue={track.coverHue}
            src={track.coverUrl}
            className="w-32 rotate-3 rounded-2xl shadow-2xl shadow-black/50 transition-transform hover:rotate-0 sm:w-52"
          />
        </Link>
      </div>
    </section>
  )
}
