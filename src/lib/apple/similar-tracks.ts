import { isPlayable, type PlayableTrack, type Track } from "@/lib/types"
import { songToTrack } from "./convert"
import type { MusicKitInstance } from "./musickit-client"
import { STOREFRONT } from "./storefront"
import type { AmArtist, AmList, AmSong } from "./types"

/** 한 번에 이어 붙이는 곡 수 */
const MAX_TRACKS = 10
/** 비슷한 아티스트 중 몇 명에서 고를지 (Apple이 10명쯤 줘요) */
const ARTIST_COUNT = 6
/** 비슷한 아티스트 한 명에서 고르는 곡 수. 지금 아티스트 곡은 1곡만 넣어요 */
const PER_ARTIST = 2

function shuffled<T>(list: T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** 곡의 카탈로그 아이디. 보관함에만 있는 곡(직접 올린 곡)은 없어요 */
function catalogIdOf(track: Track): string | undefined {
  if (track.playParams?.catalogId) return track.playParams.catalogId
  return track.id.startsWith("i.") ? undefined : track.id
}

/** 아티스트 아이디를 모르면(보관함 곡 등) 카탈로그 곡에서 찾아요 */
async function artistIdOf(music: MusicKitInstance, track: Track): Promise<string | undefined> {
  if (track.artistId) return track.artistId
  const songId = catalogIdOf(track)
  if (!songId) return undefined
  const { data } = await music.api.music<AmList<AmSong>>(`/v1/catalog/${STOREFRONT}/songs/${songId}`)
  return data.data[0]?.relationships?.artists?.data[0]?.id
}

/**
 * 재생 목록이 끝나 갈 때 이어 틀 비슷한 곡을 골라요 (자동 재생).
 * Apple의 추천 API는 로그인한 사용자만 돼서, 개발자 토큰으로 되는 "비슷한 아티스트"의 인기곡에서 골라요.
 * 요청은 두 번: 지금 아티스트(비슷한 아티스트 + 인기곡) → 비슷한 아티스트들의 인기곡을 한꺼번에.
 * exclude에 있는 곡(이미 목록에 있는 곡)은 빼고, 아티스트가 번갈아 나오게 섞어요.
 */
export async function findSimilarTracks(
  music: MusicKitInstance,
  seed: Track,
  exclude: ReadonlySet<string>
): Promise<PlayableTrack[]> {
  const artistId = await artistIdOf(music, seed)
  if (!artistId) return []

  const { data: base } = await music.api.music<AmList<AmArtist>>(`/v1/catalog/${STOREFRONT}/artists/${artistId}`, {
    views: "similar-artists,top-songs",
  })
  const artist = base.data[0]
  if (!artist) return []
  const similar = shuffled(artist.views?.["similar-artists"]?.data ?? []).slice(0, ARTIST_COUNT)
  const others = similar.length
    ? (
        await music.api.music<AmList<AmArtist>>(`/v1/catalog/${STOREFRONT}/artists`, {
          ids: similar.map((a) => a.id).join(","),
          views: "top-songs",
        })
      ).data.data
    : []

  const seen = new Set(exclude)
  const pick = (from: AmArtist, count: number): PlayableTrack[] => {
    const out: PlayableTrack[] = []
    for (const song of shuffled(from.views?.["top-songs"]?.data ?? [])) {
      if (out.length >= count) break
      const track = songToTrack(song)
      if (!track || !isPlayable(track) || seen.has(track.id)) continue
      seen.add(track.id)
      // 인기곡 목록에는 아티스트 정보가 안 붙어서 직접 넣어요 (다음 자동 재생의 씨앗이 돼요)
      out.push({ ...track, artistId: from.id })
    }
    return out
  }

  // 아티스트마다 고른 곡을 한 줄씩 번갈아 꺼내요 (같은 가수가 연달아 나오지 않게)
  const groups = shuffled([pick(artist, 1), ...others.map((a) => pick(a, PER_ARTIST))]).filter((g) => g.length)
  const result: PlayableTrack[] = []
  for (let round = 0; result.length < MAX_TRACKS && groups.some((g) => g[round]); round++) {
    for (const group of groups) {
      if (group[round] && result.length < MAX_TRACKS) result.push(group[round])
    }
  }
  return result
}
