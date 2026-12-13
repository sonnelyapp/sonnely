import { artworkUrl, songToTrack } from "./convert"
import type { MusicKitInstance } from "./musickit-client"
import { STOREFRONT } from "./storefront"
import type { AmAlbum, AmArtist, AmPlaylist, AmSong } from "./types"
import type { Track } from "@/lib/types"

/** 검색창 아래 바로가기 한 줄 */
export type TopResult = {
  key: string
  title: string
  /** 검색창이 고른 말로 보여 줄 종류 */
  resultKind: "artist" | "album" | "playlist" | "song"
  /** 앨범 아티스트, 플레이리스트 큐레이터, 곡 아티스트 */
  by?: string
  image?: string
  /** 아티스트는 동그란 사진이에요 */
  round?: boolean
} & ({ href: string; track?: undefined } | { href?: undefined; track: Track })

export type Suggestions = { terms: string[]; top: TopResult[] }

type AmSuggestion =
  | { kind: "terms"; displayTerm?: string; searchTerm: string }
  | { kind: "topResults"; content?: AmSong | AmAlbum | AmArtist | AmPlaylist }

const TOP_LIMIT = 5
const IMAGE_SIZE = 96

/** 같은 글자는 다시 묻지 않아요 (이번 방문 동안) */
const cache = new Map<string, Suggestions>()

function toTopResult(content: AmSong | AmAlbum | AmArtist | AmPlaylist): TopResult | null {
  const a = content.attributes
  if (!a) return null
  const image = artworkUrl(a.artwork?.url, IMAGE_SIZE)
  switch (content.type) {
    case "artists":
      return {
        key: `artist-${content.id}`,
        title: a.name,
        resultKind: "artist",
        image,
        round: true,
        href: `/artist/${content.id}`,
      }
    case "albums": {
      const album = content.attributes!
      return {
        key: `album-${content.id}`,
        title: album.name,
        resultKind: "album",
        by: album.artistName,
        image,
        href: `/album/${content.id}`,
      }
    }
    case "playlists": {
      const playlist = content.attributes!
      return {
        key: `playlist-${content.id}`,
        title: playlist.name,
        resultKind: "playlist",
        by: playlist.curatorName,
        image,
        href: `/playlist/${content.id}`,
      }
    }
    case "songs": {
      const track = songToTrack(content)
      if (!track) return null
      return {
        key: `song-${content.id}`,
        title: track.title,
        resultKind: "song",
        by: track.artistName,
        image,
        track,
      }
    }
    default:
      return null
  }
}

/** Apple Music 추천 검색어와 바로가기 (곡·아티스트·앨범·플레이리스트) */
export async function fetchSuggestions(music: MusicKitInstance, term: string): Promise<Suggestions> {
  const key = term.trim().toLowerCase()
  const hit = cache.get(key)
  if (hit) return hit

  const { data } = await music.api.music<{ results?: { suggestions?: AmSuggestion[] } }>(
    `/v1/catalog/${STOREFRONT}/search/suggestions`,
    { term: term.trim(), kinds: "terms,topResults", types: "artists,albums,songs,playlists", limit: 10 }
  )
  const terms: string[] = []
  const top: TopResult[] = []
  for (const s of data.results?.suggestions ?? []) {
    if (s.kind === "terms") {
      const text = s.displayTerm ?? s.searchTerm
      if (text && !terms.includes(text)) terms.push(text)
    } else if (s.content && top.length < TOP_LIMIT) {
      const item = toTopResult(s.content)
      if (item) top.push(item)
    }
  }
  const result = { terms, top }
  cache.set(key, result)
  return result
}
