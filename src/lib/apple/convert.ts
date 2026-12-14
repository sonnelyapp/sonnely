import type { ArtistSummary, Collection, Station, Track } from "@/lib/types"
import type { AmAlbum, AmArtist, AmArtwork, AmPlaylist, AmSong, AmStation } from "./types"

/** 주소 틀의 {w}x{h} 자리에 크기를 넣어요 */
export function artworkUrl(template: string | undefined, size: number): string | undefined {
  if (!template) return undefined
  return template
    .replace("{w}", String(size))
    .replace("{h}", String(size))
    .replace("{c}", "bb")
    .replace("{f}", "jpg")
}

function artwork(art: AmArtwork | undefined, size = 600) {
  return { template: art?.url, url: artworkUrl(art?.url, size) }
}

/** 커버가 없을 때 아이디마다 정해진 색이 나오게 해요 */
export function hueFromId(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360
  return h
}

/** 곡 주소(…/album/이름/앨범ID?i=곡ID)에서 앨범 아이디를 꺼내요 */
function albumIdFromUrl(url: string | undefined): string | undefined {
  return url?.match(/\/album\/[^/]+\/(\d+)/)?.[1]
}

export function songToTrack(song: AmSong): Track | null {
  const a = song.attributes
  if (!a || song.type === "music-videos" || song.type === "library-music-videos") return null
  const isLibrary = song.type === "library-songs"
  const catalog = song.relationships?.catalog?.data[0]
  const catalogId = isLibrary ? (a.playParams?.catalogId ?? catalog?.id) : song.id
  const id = catalogId ?? song.id
  const art = artwork(a.artwork)
  return {
    id,
    libraryId: isLibrary ? song.id : undefined,
    title: a.name,
    artistName: a.artistName,
    artistId: isLibrary ? undefined : song.relationships?.artists?.data[0]?.id,
    albumName: a.albumName,
    albumId: isLibrary
      ? albumIdFromUrl(catalog?.attributes?.url)
      : (song.relationships?.albums?.data[0]?.id ?? albumIdFromUrl(a.url)),
    durationSec: Math.round((a.durationInMillis ?? 0) / 1000),
    coverUrl: art.url,
    artwork: art.template,
    coverColor: a.artwork?.bgColor ? `#${a.artwork.bgColor}` : undefined,
    coverHue: hueFromId(id),
    explicit: a.contentRating === "explicit",
    releaseDate: a.releaseDate,
    genre: a.genreNames?.find((g) => g !== "음악" && g !== "Music"),
    trackNumber: a.trackNumber,
    discNumber: a.discNumber,
    playParams: a.playParams,
    previewUrl: a.previews?.[0]?.url,
    dateAdded: a.dateAdded,
    appleMusicUrl: isLibrary ? catalog?.attributes?.url : a.url,
  }
}

export function songsToTracks(songs: AmSong[] | undefined): Track[] {
  return (songs ?? []).flatMap((s) => songToTrack(s) ?? [])
}

function albumToCollection(album: AmAlbum): Collection | null {
  const a = album.attributes
  if (!a) return null
  return {
    kind: "album",
    id: album.id,
    title: a.name,
    subtitle: a.artistName,
    coverUrl: artwork(a.artwork, 400).url,
    coverHue: hueFromId(album.id),
    // 보관함 앨범(l.xxx)도 같은 주소를 써요. 페이지가 아이디를 보고 알아서 불러와요
    href: `/album/${album.id}`,
    releaseDate: a.releaseDate,
    explicit: a.contentRating === "explicit",
    dateAdded: a.dateAdded,
    appleMusicUrl: a.url,
  }
}

function playlistToCollection(playlist: AmPlaylist, fallbackCurator = ""): Collection | null {
  const a = playlist.attributes
  if (!a) return null
  return {
    kind: "playlist",
    id: playlist.id,
    title: a.name,
    subtitle: a.curatorName ?? fallbackCurator,
    coverUrl: artwork(a.artwork, 400).url,
    coverHue: hueFromId(playlist.id),
    href: `/playlist/${playlist.id}`,
    dateAdded: a.dateAdded,
    appleMusicUrl: a.url,
  }
}

function isAlbum(item: AmAlbum | AmPlaylist): item is AmAlbum {
  return item.type === "albums" || item.type === "library-albums"
}

export function toCollections(items: (AmAlbum | AmPlaylist)[] | undefined, curator = ""): Collection[] {
  return (items ?? []).flatMap((item) => {
    const card = isAlbum(item) ? albumToCollection(item) : playlistToCollection(item, curator)
    return card ?? []
  })
}

export function stationToCard(station: AmStation): Station | null {
  const a = station.attributes
  if (!a) return null
  const notes = a.editorialNotes
  return {
    id: station.id,
    name: a.name,
    coverUrl: artworkUrl(a.artwork?.url, 400),
    coverHue: hueFromId(station.id),
    isLive: a.isLive === true,
    tagline: notes?.tagline ?? notes?.short,
  }
}

/** 라디오를 트는 동안 재생 막대에 보여줄 곡 대신 정보. 생방송은 곡 정보가 오지 않아요 */
export function stationAsTrack(station: Station): Track {
  return {
    id: station.id,
    title: station.name,
    artistName: station.isLive ? "라이브 라디오" : "라디오",
    durationSec: 0,
    coverUrl: station.coverUrl,
    coverHue: station.coverHue,
    explicit: false,
  }
}

export function stationsToCards(stations: AmStation[] | undefined): Station[] {
  return (stations ?? []).flatMap((s) => stationToCard(s) ?? [])
}

/** One Recently added entry: an album/playlist card, or a station that plays on click */
export type AddedItem =
  | { kind: "collection"; id: string; item: Collection }
  | { kind: "station"; id: string; station: Station }

/** Recently added mixes albums, playlists and stations; keep Apple's order (newest first) */
export function toAddedItems(items: (AmAlbum | AmPlaylist | AmStation)[] | undefined): AddedItem[] {
  return (items ?? []).flatMap((item): AddedItem[] => {
    if (item.type === "stations") {
      const station = stationToCard(item)
      return station ? [{ kind: "station", id: station.id, station }] : []
    }
    return toCollections([item]).map((card) => ({ kind: "collection", id: card.id, item: card }))
  })
}

export function artistToSummary(artist: AmArtist): ArtistSummary | null {
  const a = artist.attributes
  if (!a) return null
  return {
    id: artist.id,
    name: a.name,
    imageUrl: artworkUrl(a.artwork?.url, 400),
    genre: a.genreNames?.[0],
  }
}

/** 앨범·플레이리스트 설명에 섞여 오는 HTML 태그를 걷어내요 */
export function plainText(html: string | undefined): string | undefined {
  if (!html) return undefined
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim()
}

/** 앨범 수록곡. 수록곡에는 앨범·아티스트 아이디가 빠져 있어서 앨범 것으로 채워요 */
export function albumTracks(album: AmAlbum): Track[] {
  // 보관함 앨범의 아티스트 아이디는 보관함 것이라 아티스트 페이지로 못 가요
  const artistId = album.type === "albums" ? album.relationships?.artists?.data[0]?.id : undefined
  const artistName = album.attributes?.artistName
  const catalogAlbumId = album.type === "albums" ? album.id : undefined
  return songsToTracks(album.relationships?.tracks?.data).map((t) => ({
    ...t,
    albumId: t.albumId ?? catalogAlbumId,
    artistId: t.artistId ?? (t.artistName === artistName ? artistId : undefined),
  }))
}
