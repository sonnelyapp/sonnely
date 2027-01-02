"use client"

import { useState } from "react"

import { TrackRow } from "@/components/track/track-row"
import { Button } from "@/components/ui/button"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"

/** 처음에 이만큼만 보여 주고, 아래 아티스트·앨범이 바로 보이게 해요 */
const PREVIEW_COUNT = 6

/** 검색 결과의 곡 목록. 길면 앞부분만 두고 더보기로 펼쳐요 */
export function SearchTracks({ tracks }: { tracks: Track[] }) {
  const t = useT().search
  const [expanded, setExpanded] = useState(false)
  const needsToggle = tracks.length > PREVIEW_COUNT
  const visible = expanded || !needsToggle ? tracks : tracks.slice(0, PREVIEW_COUNT)

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[1.375rem] font-bold tracking-tight">{t.songs}</h2>
      <ul className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
        {visible.map((t) => (
          <TrackRow key={t.id} track={t} queue={tracks} showAlbum={false} />
        ))}
      </ul>
      {needsToggle && (
        <Button
          type="button"
          variant="ghost"
          className="self-start text-muted-foreground hover:text-foreground"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          {expanded ? t.showLess : t.showMore(tracks.length - PREVIEW_COUNT)}
        </Button>
      )}
    </section>
  )
}
