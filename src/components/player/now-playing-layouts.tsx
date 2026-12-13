"use client"

/** 재생 화면 모드마다 화면을 짜는 곳이에요. 공용 조각(제목·컨트롤·옆 칸)은 now-playing-parts.tsx에 있어요 */

import { useState } from "react"
import { ListMusic, LoaderCircle, MessageSquareQuote, Pause, Play, SkipBack, SkipForward } from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { TrackMenu } from "@/components/track/track-menu"
import { artworkUrl } from "@/lib/apple/convert"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { LyricsView } from "./lyrics-view"
import { MotionArtwork } from "./motion-artwork"
import { Controls, QueueList, SidePanel, SLIDER_CLASS, TrackInfo } from "./now-playing-parts"
import { usePlayer } from "./player-provider"
import { Shelf } from "./shelf"
import { SeekSlider } from "./sliders"
import type { LyricsState } from "./use-lyrics"

export type LayoutProps = { track: Track; lyrics: LyricsState; onNavigate: () => void }

/** 기본: 왼쪽 큰 커버와 컨트롤, 오른쪽 다음 곡·곡 정보 */
export function ClassicLayout({ track, lyrics, onNavigate }: LayoutProps) {
  return (
    // 좌·우 여백을 살짝 다르게 해서 전체 구성을 오른쪽으로 옮겨요
    <div className="min-h-0 flex-1 overflow-y-auto md:grid md:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] md:gap-16 md:overflow-hidden md:pr-8 md:pb-10 md:pl-24 lg:gap-24 lg:pr-10 lg:pl-28">
      <div className="flex flex-col gap-6 px-6 pt-4 md:justify-center md:px-0 md:pt-0">
        <div className="mx-auto aspect-square w-full max-w-[min(80vw,22rem)] md:mx-0 md:max-w-[min(100%,46vh)]">
          <CoverArt
            hue={track.coverHue}
            src={track.coverUrl}
            className="size-full rounded-xl shadow-2xl shadow-black/40"
          >
            <MotionArtwork track={track} />
          </CoverArt>
        </div>
        <TrackInfo track={track} onNavigate={onNavigate} />
        <Controls />
      </div>
      <SidePanel
        track={track}
        lyrics={lyrics.lyrics}
        onNavigate={onNavigate}
        className="px-6 pt-10 pb-8 md:px-0 md:pt-8 md:pb-0"
      />
    </div>
  )
}

/** 몰입: 커버·가사가 경계선 없이 이어지고, 곡 카드는 왼쪽 아래에 떠 있어요 */
export function ImmersiveLayout({ track, lyrics: { lyrics }, onNavigate }: LayoutProps) {
  const [picked, setPicked] = useState<"lyrics" | "queue">("lyrics")
  const t = useT().nowPlaying
  const panel = picked === "lyrics" && lyrics !== null ? "lyrics" : "queue"
  const panels = [
    { id: "queue" as const, label: t.upNext, Icon: ListMusic },
    ...(lyrics ? [{ id: "lyrics" as const, label: t.lyrics, Icon: MessageSquareQuote }] : []),
  ]

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* 가사는 화면 오른쪽 절반에 두고, 커버와 겹치지 않게 옮겨요 */}
      <div className="relative mt-[42vw] flex min-h-0 flex-1 flex-col md:mt-0 md:ml-[48%] lg:ml-[50%]">
        {panel === "lyrics" ? (
          lyrics && (
            <LyricsView
              lyrics={lyrics}
              variant="side"
              className="min-h-0 flex-1 px-6 pb-24 md:px-6 md:pr-12 lg:px-8 lg:pr-16"
            />
          )
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-6 pb-28 md:px-6 md:pt-16 md:pr-12 lg:px-8 lg:pr-16">
            <p className="mb-3 text-sm font-bold text-muted-foreground">{t.upNext}</p>
            <QueueList />
          </div>
        )}
        {panels.length > 1 && (
          <div
            role="tablist"
            aria-label={t.sidePanel}
            className="absolute right-5 bottom-6 hidden gap-0.5 rounded-xl border border-white/15 bg-black/25 p-1 backdrop-blur-md md:flex lg:right-10 lg:bottom-8"
          >
            {panels.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={panel === id}
                aria-label={label}
                title={label}
                onClick={() => setPicked(id)}
                className={cn(
                  "grid h-9 w-11 place-items-center rounded-lg transition-colors",
                  panel === id ? "bg-white/20 text-foreground" : "text-white/55 hover:text-foreground"
                )}
              >
                <Icon className="size-5" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:inset-x-auto md:right-auto md:bottom-0 md:left-0 md:justify-start md:p-8 lg:p-10">
        <div className="pointer-events-auto w-full max-w-sm">
          <ImmersiveCard track={track} onNavigate={onNavigate} />
        </div>
      </div>
    </div>
  )
}

/** 커버 색이 비치는 밝은 유리 카드. 곡 이름과 재생 버튼, 재생 위치 */
function ImmersiveCard({ track, onNavigate }: { track: Track; onNavigate: () => void }) {
  const { isPlaying, loading, station, toggle, next, prev } = usePlayer()
  const t = useT()
  const live = station?.isLive === true
  const button = "grid size-9 shrink-0 place-items-center rounded-full hover:bg-foreground/10 disabled:opacity-35"

  return (
    <div className="np-card flex w-full max-w-sm flex-col gap-2.5 rounded-2xl py-3 pr-2 pl-4">
      <div className="flex items-center gap-1">
        <div className="mr-1 min-w-0 flex-1">
          <TrackInfo track={track} onNavigate={onNavigate} size="sm" />
        </div>
        <button type="button" onClick={prev} disabled={live} aria-label={t.player.previous} className={button}>
          <SkipBack className="size-4 fill-current" />
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-label={loading ? t.player.loading : isPlaying ? t.player.pause : t.player.play}
          className={button}
        >
          {loading ? (
            <LoaderCircle className="size-5 animate-spin" />
          ) : isPlaying ? (
            <Pause className="size-5 fill-current" />
          ) : (
            <Play className="size-5 fill-current" />
          )}
        </button>
        <button type="button" onClick={next} disabled={live} aria-label={t.player.next} className={button}>
          <SkipForward className="size-4 fill-current" />
        </button>
        {!live && <TrackMenu track={track} />}
      </div>
      {!live && <SeekSlider className={cn(SLIDER_CLASS, "mr-2")} />}
    </div>
  )
}

/** 바이닐: 재킷에서 LP판이 빠져나와 돌아가요 */
export function VinylLayout({
  track,
  playing,
  onNavigate,
}: {
  track: Track
  playing: boolean
  onNavigate: () => void
}) {
  const t = useT().nowPlaying
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-8 overflow-y-auto px-6 pt-6 pb-10 md:flex-row md:justify-center md:gap-16 md:overflow-hidden md:px-14 md:pt-0 lg:gap-24">
      <Vinyl track={track} playing={playing} />
      <div className="flex w-full max-w-sm flex-col gap-6">
        <TrackInfo track={track} onNavigate={onNavigate} />
        <Controls />
        <div className="hidden md:block">
          <p className="mb-2 text-xs font-bold text-muted-foreground">{t.upNext}</p>
          <QueueList limit={3} />
        </div>
      </div>
    </div>
  )
}

/** 진열대: 재생 목록 커버를 옆으로 넘겨 곡을 골라요. 아래 제목은 지금 보고 있는 커버의 곡이에요 */
export function ShelfLayout({ track, onNavigate }: { track: Track; onNavigate: () => void }) {
  return (
    <Shelf
      track={track}
      renderInfo={(focused) => (
        <div className="flex w-full max-w-sm flex-col gap-5 px-6 text-center">
          <TrackInfo track={focused} onNavigate={onNavigate} />
          <Controls />
        </div>
      )}
    />
  )
}

/** 가사: 가사가 화면을 채우고, 부르는 줄은 글자에 색이 차올라요 */
export function LyricsLayout({ track, lyrics: { lyrics, instrumental }, onNavigate }: LayoutProps) {
  const t = useT().nowPlaying
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {lyrics ? (
        <LyricsView lyrics={lyrics} variant="focus" className="mx-auto w-full max-w-3xl flex-1 px-6 md:px-10" />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
          <CoverArt
            hue={track.coverHue}
            src={track.coverUrl}
            className="size-48 rounded-xl shadow-2xl shadow-black/40 md:size-64"
          >
            <MotionArtwork track={track} />
          </CoverArt>
          <p className="text-sm text-muted-foreground">
            {lyrics === undefined ? t.findingLyrics : instrumental ? t.instrumental : t.noLyrics}
          </p>
        </div>
      )}
      <div className="grid shrink-0 items-center gap-4 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] md:grid-cols-[1fr_minmax(0,26rem)_1fr] md:px-8 md:pb-6">
        <div className="flex min-w-0 items-center gap-3">
          <CoverArt hue={track.coverHue} src={track.coverUrl} className="size-12 rounded-md" />
          <TrackInfo track={track} onNavigate={onNavigate} size="sm" />
        </div>
        <Controls compact />
      </div>
    </div>
  )
}

/** 몰입 모드 바탕: 선명한 커버가 왼쪽에서 오른쪽으로 부드럽게 스며들어 경계선이 없어요 */
export function CoverBackdrop({ track }: { track: Track }) {
  const src = artworkUrl(track.artwork, 1400) ?? track.coverUrl
  return (
    <div className="absolute inset-0 overflow-hidden bg-black" aria-hidden>
      <CoverArt
        hue={track.coverHue}
        src={track.coverUrl}
        plain
        className="absolute inset-0 size-full scale-125 rounded-none blur-3xl brightness-[0.45] saturate-150"
      />
      <CoverArt
        hue={track.coverHue}
        src={src}
        plain
        // 가사가 시작하는 곳까지 덮고, 마스크로 길게 스며들게 해요 (좁으면 끝에서 세로 선이 생겨요)
        className="np-cover-fade absolute top-0 left-0 h-[70%] w-full rounded-none md:h-full md:w-[min(88vw,64rem)] md:-translate-x-[2%]"
      >
        <MotionArtwork track={track} />
      </CoverArt>
      {/* 오른쪽만 서서히 어둡게. 중간에서 농도 점프가 나면 경계선처럼 보여서 완만하게 가요 */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(0_0_0/0.15)_0%,transparent_35%,rgb(0_0_0/0.45)_100%)] md:bg-[linear-gradient(90deg,transparent_18%,rgb(0_0_0/0.12)_42%,rgb(0_0_0/0.4)_68%,rgb(0_0_0/0.68)_88%,rgb(0_0_0/0.8)_100%)]" />
    </div>
  )
}

/**
 * 재킷(커버)과 LP판. 판 가운데 라벨에도 커버가 들어가요.
 * 재생하면 판이 오른쪽으로 빠져나와 돌고, 멈추면 재킷 안으로 들어가며 멈춰요.
 */
function Vinyl({ track, playing }: { track: Track; playing: boolean }) {
  return (
    <div
      className="relative shrink-0 [--vs:min(60vw,16rem)] md:[--vs:min(28vw,50vh,22rem)]"
      style={{ width: "calc(var(--vs) * 1.5)", height: "var(--vs)" }}
    >
      <div
        className="absolute left-0 rounded-full shadow-[0_30px_70px_rgb(0_0_0/0.6)] transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{
          top: "calc(var(--vs) * 0.02)",
          width: "calc(var(--vs) * 0.96)",
          height: "calc(var(--vs) * 0.96)",
          transform: `translateX(calc(var(--vs) * ${playing ? 0.5 : 0.08}))`,
        }}
      >
        <div className="np-disc absolute inset-0" data-paused={playing ? undefined : ""}>
          <div className="absolute inset-[32%] overflow-hidden rounded-full ring-2 ring-black/60">
            <CoverArt hue={track.coverHue} src={track.coverUrl} plain className="size-full rounded-none" />
            <span className="absolute top-1/2 left-1/2 size-[8%] -translate-1/2 rounded-full bg-neutral-950 ring-2 ring-white/25" />
          </div>
        </div>
        <div className="np-sheen pointer-events-none absolute inset-0" />
      </div>
      <CoverArt
        hue={track.coverHue}
        src={track.coverUrl}
        className="absolute top-0 left-0 z-10 size-[var(--vs)] rounded-[4px] shadow-[24px_0_50px_rgb(0_0_0/0.55)]"
      >
        <span className="absolute inset-y-0 right-0 w-px bg-white/15" aria-hidden />
      </CoverArt>
    </div>
  )
}
