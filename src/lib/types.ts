/** 화면에서 쓰는 곡. Apple Music 카탈로그 곡과 내 보관함 곡을 같은 모양으로 맞춰요 */
export type Track = {
  /** 카탈로그 아이디 (보관함에만 있는 곡이면 보관함 아이디) */
  id: string
  /** 보관함에서 불러온 곡이면 보관함 아이디 (i.xxx) */
  libraryId?: string
  title: string
  artistName: string
  /** 아티스트 페이지 아이디. 모르면 검색으로 이어줘요 */
  artistId?: string
  albumName?: string
  albumId?: string
  durationSec: number
  /** 600px 커버 */
  coverUrl?: string
  /** 원하는 크기로 바꿔 쓰는 커버 주소 틀 (artworkUrl로 써요) */
  artwork?: string
  /** 커버 대표색 (#rrggbb). 이미지를 읽기 전 배경색에 써요 */
  coverColor?: string
  /** 커버가 없을 때 그라데이션 색 (0~360) */
  coverHue: number
  explicit: boolean
  releaseDate?: string
  genre?: string
  trackNumber?: number
  discNumber?: number
  /** 재생할 수 없는 곡 (이 지역에서 서비스하지 않는 곡 등) */
  playable: boolean
}

/** 앨범·플레이리스트 카드 */
export type Collection = {
  kind: "album" | "playlist"
  id: string
  title: string
  /** 앨범은 아티스트, 플레이리스트는 만든 곳 */
  subtitle: string
  coverUrl?: string
  coverHue: number
  /** 상세 페이지 주소 */
  href: string
  releaseDate?: string
  explicit?: boolean
}

export type ArtistSummary = {
  id: string
  name: string
  imageUrl?: string
  genre?: string
}
