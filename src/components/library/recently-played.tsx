"use client"

import { CollectionCard, FeaturedCard } from "@/components/collection/collection-card"
import { ShelfSection } from "@/components/collection/shelf-section"
import { useAppleApi } from "@/components/apple/use-apple-api"
import { FeaturedStationCard, StationCard } from "@/components/radio/station-card"
import { stationToCard, toCollections } from "@/lib/apple/convert"
import type { AmAlbum, AmList, AmPlaylist, AmRecommendation, AmStation } from "@/lib/apple/types"
import { useT } from "@/lib/i18n/locale"
import type { Collection, Station } from "@/lib/types"

type Content = AmAlbum | AmPlaylist | AmStation

/** 줄 하나에 들어가는 카드: 앨범·플레이리스트 또는 라디오 스테이션 */
type ShelfItem = { kind: "collection"; key: string; item: Collection } | { kind: "station"; key: string; station: Station }

/** Apple이 준 순서 그대로, 앨범·플레이리스트와 스테이션을 섞어서 카드로 바꿔요 */
function toShelfItems(items: Content[] | undefined): ShelfItem[] {
  return (items ?? []).flatMap((content): ShelfItem[] => {
    if (content.type === "stations") {
      const station = stationToCard(content)
      return station ? [{ kind: "station", key: `station-${station.id}`, station }] : []
    }
    return toCollections([content]).map((item) => ({ kind: "collection", key: `${item.kind}-${item.id}`, item }))
  })
}

function ShelfCard({ entry, large = false, wide }: { entry: ShelfItem; large?: boolean; wide?: boolean }) {
  if (entry.kind === "station") {
    return large ? <FeaturedStationCard station={entry.station} wide={wide} /> : <StationCard station={entry.station} />
  }
  return large ? <FeaturedCard item={entry.item} wide={wide} /> : <CollectionCard item={entry.item} />
}

/** 추천 묶음을 이만큼까지 보여줘요 (첫 묶음은 큰 카드, 나머지는 보통 카드 줄) */
const MAX_GROUPS = 5

/**
 * 홈: Apple Music이 골라 주는 "나만을 위한 추천" (Apple ID를 연결했을 때만).
 * 첫 묶음은 큰 카드로, 나머지 묶음은 제목을 단 카드 줄로 보여줘요.
 */
export function ForYou() {
  const t = useT().home
  const state = useAppleApi<AmList<AmRecommendation>>("/v1/me/recommendations", { limit: 10 })
  if (state.status !== "done") return null

  const groups = state.data.data
    // "최근 재생한 음악" 묶음은 바로 아래 RecentlyPlayed 줄과 겹쳐서 빼요
    .filter((group) => group.attributes?.kind !== "recently-played")
    .map((group) => ({
      id: group.id,
      title: group.attributes?.title?.stringForDisplay ?? t.recommended,
      items: toShelfItems(group.relationships?.contents?.data),
    }))
    .filter((group) => group.items.length > 0)
    .slice(0, MAX_GROUPS)
  if (groups.length === 0) return null

  const [first, ...rest] = groups
  return (
    <>
      <ShelfSection title={first.title} size="large">
        {first.items.map((entry, i) => (
          <ShelfCard key={entry.key} entry={entry} large wide={i === 0} />
        ))}
      </ShelfSection>
      {rest.map((group) => (
        <ShelfSection key={group.id} title={group.title}>
          {group.items.map((entry) => (
            <ShelfCard key={entry.key} entry={entry} />
          ))}
        </ShelfSection>
      ))}
    </>
  )
}

/** 홈: 최근에 들은 앨범·플레이리스트·라디오 (Apple ID를 연결했을 때만) */
export function RecentlyPlayed() {
  const t = useT().home
  const state = useAppleApi<AmList<Content>>("/v1/me/recent/played", { limit: 10 })
  if (state.status !== "done") return null

  const items = toShelfItems(state.data.data)
  if (items.length === 0) return null

  return (
    <ShelfSection title={t.recentlyPlayed} href="/library">
      {items.map((entry) => (
        <ShelfCard key={entry.key} entry={entry} />
      ))}
    </ShelfSection>
  )
}
