import Link from "next/link"
import { Lock } from "lucide-react"

import type { PlaylistSummary } from "@/lib/playlists"

import { PlaylistCover } from "./playlist-cover"

/** 플레이리스트 카드: 커버, 이름, 곡 수 */
export function PlaylistCard({ playlist, showOwner = false }: { playlist: PlaylistSummary; showOwner?: boolean }) {
  return (
    <Link href={`/playlist/${playlist.id}`} className="group flex min-w-0 flex-col gap-2">
      <PlaylistCover
        covers={playlist.covers}
        className="w-full rounded-xl transition-transform group-hover:scale-[1.02]"
      />
      <div className="min-w-0">
        <p className="flex items-center gap-1 truncate text-sm font-semibold group-hover:underline">
          {!playlist.isPublic && <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-label="비공개" />}
          <span className="truncate">{playlist.title}</span>
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {showOwner && `${playlist.owner.name} · `}곡 {playlist.trackCount}개
        </p>
      </div>
    </Link>
  )
}

export function PlaylistGrid({ children }: { children: React.ReactNode }) {
  return <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">{children}</ul>
}
