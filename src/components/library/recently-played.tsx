"use client"

import { CollectionCard, FeaturedCard } from "@/components/collection/collection-card"
import { ShelfSection } from "@/components/collection/shelf-section"
import { useAppleApi } from "@/components/apple/use-apple-api"
import { toCollections } from "@/lib/apple/convert"
import type { AmAlbum, AmList, AmPlaylist, AmRecommendation, AmStation } from "@/lib/apple/types"

type Content = AmAlbum | AmPlaylist | AmStation

/** 스테이션은 아직 재생할 수 없어서 앨범·플레이리스트만 남겨요 */
function playable(items: Content[] | undefined): (AmAlbum | AmPlaylist)[] {
  return (items ?? []).filter((item): item is AmAlbum | AmPlaylist => item.type !== "stations")
}

/** 추천 묶음을 이만큼까지 보여줘요 (첫 묶음은 큰 카드, 나머지는 보통 카드 줄) */
const MAX_GROUPS = 4

/**
 * 홈: Apple Music이 골라 주는 "나만을 위한 추천" (Apple ID를 연결했을 때만).
 * 첫 묶음은 큰 카드로, 나머지 묶음은 제목을 단 카드 줄로 보여줘요.
 */
export function ForYou() {
  const state = useAppleApi<AmList<AmRecommendation>>("/v1/me/recommendations", { limit: 10 })
  if (state.status !== "done") return null

  const groups = state.data.data
    .map((group) => ({
      id: group.id,
      title: group.attributes?.title?.stringForDisplay ?? "추천",
      items: toCollections(playable(group.relationships?.contents?.data)),
    }))
    .filter((group) => group.items.length > 0)
    .slice(0, MAX_GROUPS)
  if (groups.length === 0) return null

  const [first, ...rest] = groups
  return (
    <>
      <ShelfSection title={first.title} size="large">
        {first.items.map((item) => (
          <FeaturedCard key={`${item.kind}-${item.id}`} item={item} />
        ))}
      </ShelfSection>
      {rest.map((group) => (
        <ShelfSection key={group.id} title={group.title}>
          {group.items.map((item) => (
            <CollectionCard key={`${item.kind}-${item.id}`} item={item} />
          ))}
        </ShelfSection>
      ))}
    </>
  )
}

/** 홈: 최근에 들은 앨범·플레이리스트 (Apple ID를 연결했을 때만) */
export function RecentlyPlayed() {
  const state = useAppleApi<AmList<Content>>("/v1/me/recent/played", { limit: 10 })
  if (state.status !== "done") return null

  const items = toCollections(playable(state.data.data))
  if (items.length === 0) return null

  return (
    <ShelfSection title="최근 재생한 음악" href="/library">
      {items.map((item) => (
        <CollectionCard key={`${item.kind}-${item.id}`} item={item} />
      ))}
    </ShelfSection>
  )
}
