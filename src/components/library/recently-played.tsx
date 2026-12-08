"use client"

import { CollectionCard, Shelf } from "@/components/collection/collection-card"
import { useAppleApi } from "@/components/apple/use-apple-api"
import { SectionHeader } from "@/components/section-header"
import { toCollections } from "@/lib/apple/convert"
import type { AmAlbum, AmList, AmPlaylist } from "@/lib/apple/types"

type Recent = AmAlbum | AmPlaylist | { id: string; type: "stations" }

/** 홈 맨 위: 최근에 들은 앨범·플레이리스트 (Apple ID를 연결했을 때만) */
export function RecentlyPlayed() {
  const state = useAppleApi<AmList<Recent>>("/v1/me/recent/played", { limit: 10 })
  if (state.status !== "done") return null

  const items = toCollections(
    state.data.data.filter((item): item is AmAlbum | AmPlaylist => item.type !== "stations")
  )
  if (items.length === 0) return null

  return (
    <section className="flex flex-col gap-3">
      <SectionHeader title="최근 재생" href="/library" />
      <Shelf>
        {items.map((item) => (
          <CollectionCard key={`${item.kind}-${item.id}`} item={item} className="snap-start" />
        ))}
      </Shelf>
    </section>
  )
}
