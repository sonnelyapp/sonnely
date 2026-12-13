"use client"

import { CoverArt } from "@/components/cover-art"
import { Controls, TrackInfo } from "../now-playing-parts"
import type { ModeProps } from "./types"

/** 아직 만들지 않은 모드가 임시로 쓰는 화면. 모드를 다 만들면 이 파일은 지워요 */
export function PlaceholderLayout({ track, onNavigate, note }: ModeProps & { note: string }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 px-6 pb-10">
      <CoverArt hue={track.coverHue} src={track.coverUrl} className="size-48 rounded-lg" />
      <p className="text-xs font-semibold text-muted-foreground">{note}</p>
      <div className="flex w-full max-w-sm flex-col gap-6">
        <TrackInfo track={track} onNavigate={onNavigate} />
        <Controls />
      </div>
    </div>
  )
}
