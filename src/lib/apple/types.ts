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

type AmNotes = { short?: string; standard?: string }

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
    /** 30초 미리듣기 */
    previews?: { url: string }[]
    /** 보관함에 담은 날짜. 공식 문서에는 없지만 웹 플레이어 통로(amp)는 줄 수 있어요 */
    dateAdded?: string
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
    /** 공유용 Apple Music 주소 */
    url?: string
    /** 보관함 앨범: 보관함에 담은 날짜 */
    dateAdded?: string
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
    /** 보관함 플레이리스트: 보관함에 담은(만든) 날짜 */
    dateAdded?: string
    playParams?: AmPlayParams
    /** 공유용 Apple Music 주소 */
    url?: string
    /** 내 보관함 플레이리스트: 내가 만들어서 곡을 넣을 수 있는지 */
    canEdit?: boolean
    /** 내 보관함 플레이리스트: 보관함에서 지울 수 있는지 ("즐겨찾는 노래"는 못 지워요) */
    canDelete?: boolean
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
    "top-songs"?: Rel<AmSong>
    "similar-artists"?: Rel<AmArtist>
    "full-albums"?: Rel<AmAlbum>
    singles?: Rel<AmAlbum>
    "latest-release"?: Rel<AmAlbum>
  }
  /** 보관함 아티스트(r.xxx)를 include=catalog 로 부르면 카탈로그 아티스트가 붙어요 */
  relationships?: { catalog?: Rel<AmArtist> }
}

type AmChart<T> = { chart: string; name: string; data: T[] }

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

/**
 * 라디오 스테이션. isLive면 Apple Music 1 같은 생방송, 아니면 장르에 맞춰 곡을 이어 틀어줘요.
 */
export type AmStation = {
  id: string
  type: "stations"
  attributes?: {
    name: string
    artwork?: AmArtwork
    isLive?: boolean
    editorialNotes?: { short?: string; tagline?: string }
  }
}

/** 라디오 장르 (댄스, 힙합/R&B …). include=stations 로 부르면 그 장르 스테이션이 붙어요 */
export type AmStationGenre = {
  id: string
  type: "station-genres"
  attributes?: { name: string }
  relationships?: { stations?: Rel<AmStation> }
}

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
