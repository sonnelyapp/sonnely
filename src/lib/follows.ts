import "server-only"

import { createClient } from "./supabase/server"

export type FollowInfo = {
  followers: number
  following: number
  /** 보는 사람(로그인 안 했으면 null) */
  viewerId: string | null
  /** 보는 사람이 이 아티스트를 팔로우하는지 */
  viewerFollows: boolean
}

/** 아티스트의 팔로워·팔로잉 수와, 보는 사람의 팔로우 여부 */
export async function fetchFollowInfo(artistId: string): Promise<FollowInfo> {
  const empty: FollowInfo = { followers: 0, following: 0, viewerId: null, viewerFollows: false }
  const supabase = await createClient()
  if (!supabase) return empty

  const { data: claims } = await supabase.auth.getClaims()
  const viewerId = claims?.claims?.sub ?? null

  const [followers, following, mine] = await Promise.all([
    supabase
      .from("follows")
      .select("follower_id", { count: "exact", head: true })
      .eq("following_id", artistId),
    supabase
      .from("follows")
      .select("following_id", { count: "exact", head: true })
      .eq("follower_id", artistId),
    viewerId && viewerId !== artistId
      ? supabase
          .from("follows")
          .select("following_id", { count: "exact", head: true })
          .eq("follower_id", viewerId)
          .eq("following_id", artistId)
      : Promise.resolve({ count: 0 }),
  ])

  return {
    followers: followers.count ?? 0,
    following: following.count ?? 0,
    viewerId,
    viewerFollows: (mine.count ?? 0) > 0,
  }
}
