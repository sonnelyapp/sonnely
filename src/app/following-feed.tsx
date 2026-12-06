import { io } from "next/cache"
import { UserCheck } from "lucide-react"

import { TrackRow } from "@/components/track/track-row"
import { timeAgo } from "@/lib/format"
import { fetchFollowingTracks } from "@/lib/tracks"

async function loadFeed() {
  const tracks = await fetchFollowingTracks()
  await io()
  return { tracks, now: Date.now() }
}

/** 내가 팔로우한 아티스트의 최근 새 곡. 로그인 안 했거나 새 곡이 없으면 아무것도 안 보여요 */
export async function FollowingFeed() {
  const { tracks, now } = await loadFeed()
  if (tracks.length === 0) return null

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline gap-3">
        <h2 className="flex items-center gap-2 self-center text-xl font-bold">
          <span className="text-primary">
            <UserCheck className="size-5" />
          </span>
          팔로잉 새 곡
        </h2>
        <p className="truncate text-sm text-muted-foreground">
          내가 팔로우한 아티스트가 최근 30일 동안 올린 곡
        </p>
      </div>
      <ul className="grid gap-x-10 lg:grid-cols-2">
        {tracks.map((track) => (
          <TrackRow
            key={track.id}
            track={track}
            queue={tracks}
            meta={timeAgo(track.createdAt, now)}
          />
        ))}
      </ul>
    </section>
  )
}
