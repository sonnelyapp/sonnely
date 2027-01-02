"use client"

/** 재생 화면 모드마다 화면을 짜는 곳이에요. 공용 조각(제목·컨트롤·옆 칸)은 now-playing-parts.tsx에 있어요 */

import { useState } from "react"
import { ListMusic, MessageSquareQuote } from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { HeroCover } from "./hero-cover"
import { LyricsView } from "./lyrics-view"
import { Controls, QueueList, SidePanel, TrackInfo } from "./now-playing-parts"
import { Shelf } from "./shelf"
import { SoftCover } from "./soft-cover"
import type { ModeProps } from "./modes/types"
import styles from "./now-playing-layouts.module.css"

/** 기본: 왼쪽 큰 커버와 컨트롤, 오른쪽 다음 곡·곡 정보 */
export function ClassicLayout({ track, lyrics, playing, onNavigate }: ModeProps) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto md:grid md:grid-cols-[minmax(0,0.82fr)_minmax(0,1fr)] md:gap-12 md:overflow-hidden md:pr-28 md:pb-8 md:pl-12 lg:gap-[5vw] lg:pr-32 lg:pl-[5vw]">
      <div className={cn(styles.settle, "flex flex-col gap-6 px-6 pt-4 md:justify-center md:px-0 md:pt-0")}>
        <div className={styles.hero} data-playing={playing ? "" : undefined}>
          <HeroCover track={track} className="size-full rounded-[1.1rem]" />
        </div>
        <div className="text-center">
          <TrackInfo track={track} onNavigate={onNavigate} />
        </div>
        <Controls />
      </div>
      <SidePanel
        track={track}
        lyrics={lyrics.lyrics}
        onNavigate={onNavigate}
        className="px-6 pt-10 pb-8 md:px-0 md:pt-6 md:pb-0"
      />
    </div>
  )
}

/** 몰입: 커버·가사가 경계선 없이 이어지고, 곡 카드는 왼쪽 아래에 떠 있어요 */
export function ImmersiveLayout({ track, lyrics: { lyrics }, onNavigate }: ModeProps) {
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
            className="np-hide np-hide-mouse absolute right-28 bottom-9 hidden gap-0.5 rounded-full bg-white/13 p-1 md:flex"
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
                  "grid h-9 w-11 place-items-center rounded-full transition-colors",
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
        <div className={cn(styles.caption, styles.settle)}>
          <TrackInfo track={track} onNavigate={onNavigate} size="xl" />
          <Controls />
        </div>
      </div>
    </div>
  )
}

/** 진열대: 재생 목록 커버를 옆으로 넘겨 곡을 골라요. 아래 제목은 지금 보고 있는 커버의 곡이에요 */
export function ShelfLayout({ track, onNavigate }: ModeProps) {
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
export function LyricsLayout({ track, lyrics: { lyrics, instrumental }, playing, onNavigate }: ModeProps) {
  const t = useT().nowPlaying
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {lyrics ? (
        <LyricsView lyrics={lyrics} variant="focus" className="mx-auto w-full max-w-[76rem] flex-1 px-6 md:px-10" />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
          <div className={styles.hero} data-playing={playing ? "" : undefined}>
            <HeroCover track={track} className="size-full rounded-[1.1rem]" />
          </div>
          <p className="text-sm text-muted-foreground">
            {lyrics === undefined ? t.findingLyrics : instrumental ? t.instrumental : t.noLyrics}
          </p>
        </div>
      )}
      <div className="grid shrink-0 items-end gap-4 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] md:grid-cols-[1fr_auto_1fr] md:px-8 md:pb-9">
        <div className="flex min-w-0 items-center gap-3.5">
          <CoverArt hue={track.coverHue} src={track.coverUrl} className="size-13 rounded-[0.7rem]" />
          <TrackInfo track={track} onNavigate={onNavigate} size="sm" />
        </div>
        <Controls />
      </div>
    </div>
  )
}

/** 몰입 모드 바탕: 선명한 커버가 왼쪽에서 오른쪽으로 부드럽게 스며들어 경계선이 없어요 */
export function CoverBackdrop({ track, palette }: { track: Track; palette: readonly string[] }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-black" aria-hidden>
      <SoftCover url={track.coverUrl} palette={palette} className="absolute inset-0 size-full opacity-45" />
      {/* 가사가 시작하는 곳까지 덮고, 마스크로 길게 스며들게 해요 (좁으면 끝에서 세로 선이 생겨요) */}
      <div className="np-cover-fade absolute top-0 left-0 h-[70%] w-full md:h-full md:w-[min(88vw,64rem)] md:-translate-x-[2%]">
        <HeroCover track={track} px={1400} className="size-full after:hidden" />
      </div>
      {/* 오른쪽만 서서히 어둡게. 중간에서 농도 점프가 나면 경계선처럼 보여서 완만하게 가요 */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(0_0_0/0.15)_0%,transparent_35%,rgb(0_0_0/0.45)_100%)] md:bg-[linear-gradient(90deg,transparent_18%,rgb(0_0_0/0.12)_42%,rgb(0_0_0/0.4)_68%,rgb(0_0_0/0.68)_88%,rgb(0_0_0/0.8)_100%)]" />
      {/* 제목과 버튼 뒤만 어둡게. 커버에 글자가 많아도 읽혀요 */}
      <div className="absolute inset-0 hidden bg-[radial-gradient(ellipse_62%_66%_at_4%_100%,rgb(0_0_0/0.94),rgb(0_0_0/0.84)_42%,rgb(0_0_0/0.4)_70%,transparent)] md:block" />
    </div>
  )
}

