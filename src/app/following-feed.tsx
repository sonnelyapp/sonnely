import { SectionHeader } from "@/components/section-header"
import { TrackTile } from "@/components/track/track-tile"
import { fetchFollowingTracks } from "@/lib/tracks"

/** 내가 팔로우한 아티스트의 최근 새 곡. 로그인 안 했거나 새 곡이 없으면 아무것도 안 보여요 */
export async function FollowingFeed() {
  const tracks = (await fetchFollowingTracks()).slice(0, 8)
  if (tracks.length === 0) return null

  return (
    <section className="flex flex-col gap-3">
      <SectionHeader title="팔로잉 새 곡" description="내가 팔로우한 아티스트가 최근 30일 동안 올린 곡" />
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {tracks.map((track) => (
          <TrackTile key={track.id} track={track} queue={tracks} />
        ))}
      </ul>
    </section>
  )
}
