/**
 * Apple Music API 응답 모양 (쓰는 값만).
 * https://developer.apple.com/documentation/applemusicapi
 */

export type AmArtwork = {
  /** {w}x{h} 자리에 크기를 넣어 쓰는 주소 틀 */
  url: string
  width?: number | null
  height?: number | null
  /** 커버 대표색 (# 없는 16진수) */
  bgColor?: string
}

export type AmPlayParams = {
  id: string
  kind: string
  isLibrary?: boolean
  /** 보관함 곡이 Apple Music 카탈로그에도 있으면 그 아이디 */
  catalogId?: string
  globalId?: string
}

export type AmNotes = { short?: string; standard?: string }

type Rel<T> = { data: T[]; next?: string }

export type AmSong = {
  id: string
  type: "songs" | "library-songs" | "music-videos" | "library-music-videos"
  attributes?: {
    name: string
    artistName: string
    albumName?: string
    durationInMillis?: number
    artwork?: AmArtwork
    playParams?: AmPlayParams
    contentRating?: string
    releaseDate?: string
    genreNames?: string[]
    trackNumber?: number
    discNumber?: number
    url?: string
  }
  relationships?: {
    artists?: Rel<{ id: string }>
    albums?: Rel<{ id: string }>
    catalog?: Rel<AmSong>
  }
}

export type AmAlbum = {
  id: string
  type: "albums" | "library-albums"
  attributes?: {
    name: string
    artistName: string
    artwork?: AmArtwork
    releaseDate?: string
    trackCount?: number
    genreNames?: string[]
    copyright?: string
    recordLabel?: string
    editorialNotes?: AmNotes
    contentRating?: string
    isSingle?: boolean
    playParams?: AmPlayParams
  }
  relationships?: {
    tracks?: Rel<AmSong>
    artists?: Rel<{ id: string }>
  }
}

export type AmPlaylist = {
  id: string
  type: "playlists" | "library-playlists"
  attributes?: {
    name: string
    curatorName?: string
    description?: AmNotes
    artwork?: AmArtwork
    lastModifiedDate?: string
    playParams?: AmPlayParams
  }
  relationships?: { tracks?: Rel<AmSong> }
}

export type AmArtist = {
  id: string
  type: "artists" | "library-artists"
  attributes?: {
    name: string
    genreNames?: string[]
    artwork?: AmArtwork
    editorialNotes?: AmNotes
  }
  views?: {
    "top-songs"?: { data: AmSong[] }
    "full-albums"?: { data: AmAlbum[] }
    singles?: { data: AmAlbum[] }
    "latest-release"?: { data: AmAlbum[] }
  }
  /** 보관함 아티스트(r.xxx)를 include=catalog 로 부르면 카탈로그 아티스트가 붙어요 */
  relationships?: { catalog?: Rel<AmArtist> }
}

export type AmResource = AmSong | AmAlbum | AmPlaylist | AmArtist

export type AmChart<T> = { chart: string; name: string; data: T[] }

export type AmChartsResponse = {
  results: {
    songs?: AmChart<AmSong>[]
    albums?: AmChart<AmAlbum>[]
    playlists?: AmChart<AmPlaylist>[]
  }
}

export type AmSearchResponse = {
  results: {
    songs?: { data: AmSong[] }
    albums?: { data: AmAlbum[] }
    artists?: { data: AmArtist[] }
    playlists?: { data: AmPlaylist[] }
  }
}

export type AmList<T> = { data: T[]; next?: string }

/** 라디오 스테이션 (홈 추천에 섞여 와요. 아직 재생은 못 해서 걸러내요) */
export type AmStation = { id: string; type: "stations" }

/** GET /v1/me/recommendations: "나만을 위한 추천" 같은 묶음 */
export type AmRecommendation = {
  id: string
  type: "personal-recommendation"
  attributes?: {
    title?: { stringForDisplay: string }
    kind?: string
  }
  relationships?: {
    contents?: { data: (AmAlbum | AmPlaylist | AmStation)[] }
  }
}
