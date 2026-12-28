import { artworkUrl, hueFromId, songToTrack } from "@/lib/apple/convert"
import { isAppleNotFoundError } from "@/lib/apple/apple-errors"
import { withAppleRetry } from "@/lib/apple/music-request"
import type { MusicKitInstance } from "@/lib/apple/musickit-client"
import { STOREFRONT } from "@/lib/apple/storefront"
import type { AmAlbum, AmArtist, AmList, AmSong } from "@/lib/apple/types"
import type { Track } from "@/lib/types"

export type RecapArtist = {
  id: string
  name: string
  imageUrl?: string
  /** Same photo for full-screen use */
  largeImageUrl?: string
  /** How many of the top songs this artist performs on */
  songCount: number
}

export type RecapAlbum = {
  id: string
  title: string
  artistName: string
  coverUrl?: string
  coverHue: number
}

export type RecapYear = {
  year: number
  /** Ranks (0-based positions in Recap.songs) of the songs released that year */
  songs: number[]
  /** The first column also holds everything older than its year */
  andEarlier: boolean
}

/** Everything the year-end cards show. Apple only gives rankings, never play counts or minutes */
export type Recap = {
  year: number
  songs: Track[]
  artists: RecapArtist[]
  albums: RecapAlbum[]
  years: RecapYear[]
  /** Songs released in the recap year or the year before */
  recentCount: number
  oldest: Track | null
}

type Ranked<K extends string> = {
  data: { relationships?: Partial<Record<K, { data: { id: string }[] }>> }[]
}

type AmMusicSummary = {
  id: string
  attributes?: { year: number; period: string }
  views?: {
    "top-songs"?: Ranked<"song">
    "top-artists"?: { data: { relationships?: { artist?: { data: AmArtist[] } } }[] }
    "top-albums"?: { data: { relationships?: { album?: { data: AmAlbum[] } } }[] }
  }
}

const MAX_YEAR_COLUMNS = 22

function releasedIn(track: Track): number | null {
  const year = Number(track.releaseDate?.slice(0, 4))
  return Number.isInteger(year) && year > 0 ? year : null
}

export function groupByReleaseYear(songs: Track[], recapYear: number): RecapYear[] {
  const released = songs.flatMap((track) => releasedIn(track) ?? [])
  if (released.length === 0) return []
  const last = Math.max(recapYear, ...released)
  const oldest = Math.min(...released)
  const first = Math.max(oldest, last - MAX_YEAR_COLUMNS + 1)
  const columns: RecapYear[] = Array.from({ length: last - first + 1 }, (_, i) => ({
    year: first + i,
    songs: [],
    andEarlier: i === 0 && oldest < first,
  }))
  songs.forEach((track, rank) => {
    const year = releasedIn(track)
    if (year !== null) columns[Math.max(year, first) - first].songs.push(rank)
  })
  return columns
}

export function buildRecap(year: number, songs: AmSong[], artists: AmArtist[], albums: AmAlbum[]): Recap | null {
  const listed = songs.flatMap((song) => {
    const track = songToTrack(song)
    return track ? { track, artistIds: song.relationships?.artists?.data.map((a) => a.id) ?? [] } : []
  })
  if (listed.length === 0) return null
  const tracks = listed.map(({ track }) => track)
  const dated = tracks.filter((track) => releasedIn(track) !== null)

  return {
    year,
    songs: tracks,
    artists: artists.flatMap((artist) => {
      const a = artist.attributes
      if (!a) return []
      return {
        id: artist.id,
        name: a.name,
        imageUrl: artworkUrl(a.artwork?.url, 300),
        largeImageUrl: artworkUrl(a.artwork?.url, 1600),
        songCount: listed.filter(({ artistIds }) => artistIds.includes(artist.id)).length,
      }
    }),
    albums: albums.flatMap((album) => {
      const a = album.attributes
      if (!a) return []
      return {
        id: album.id,
        title: a.name,
        artistName: a.artistName,
        coverUrl: artworkUrl(a.artwork?.url, 800),
        coverHue: hueFromId(album.id),
      }
    }),
    years: groupByReleaseYear(tracks, year),
    recentCount: dated.filter((track) => (releasedIn(track) ?? 0) >= year - 1).length,
    oldest: dated.reduce<Track | null>(
      (found, track) => (found && (found.releaseDate ?? "") <= (track.releaseDate ?? "") ? found : track),
      null
    ),
  }
}

/**
 * Apple's Replay summary for the newest year that has one. Null when the account has not listened enough.
 * Official API only: the amp proxy allowlist must not grow for this.
 * https://developer.apple.com/documentation/applemusicapi/get-the-user's-replay-data
 */
export async function loadRecap(music: MusicKitInstance): Promise<Recap | null> {
  let summary: AmMusicSummary | undefined
  try {
    const { data } = await withAppleRetry(() =>
      music.api.music<AmList<AmMusicSummary>>("/v1/me/music-summaries", {
        "filter[year]": "latest",
        views: "top-songs,top-artists,top-albums",
      })
    )
    summary = data.data[0]
  } catch (error) {
    if (isAppleNotFoundError(error)) return null
    throw error
  }
  const year = summary?.attributes?.year
  const views = summary?.views
  const ids = views?.["top-songs"]?.data.flatMap((entry) => entry.relationships?.song?.data[0]?.id ?? []) ?? []
  if (!year || !views || ids.length === 0) return null

  // The summary only has song ids, and the catalog answer may come back in another order
  const { data } = await withAppleRetry(() =>
    music.api.music<AmList<AmSong>>(`/v1/catalog/${STOREFRONT}/songs`, { ids: ids.join(",") })
  )
  const byId = new Map(data.data.map((song) => [song.id, song]))
  return buildRecap(
    year,
    ids.flatMap((id) => byId.get(id) ?? []),
    views["top-artists"]?.data.flatMap((entry) => entry.relationships?.artist?.data[0] ?? []) ?? [],
    views["top-albums"]?.data.flatMap((entry) => entry.relationships?.album?.data[0] ?? []) ?? []
  )
}
