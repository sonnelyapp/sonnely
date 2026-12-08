import type { Track } from "./types"

export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec))
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s.toString().padStart(2, "0")}`
}

/** 앨범·플레이리스트 전체 길이: "1시간 12분", "38분" */
export function formatTotalDuration(seconds: number): string {
  const min = Math.round(seconds / 60)
  if (min >= 60) return `${Math.floor(min / 60)}시간 ${min % 60}분`
  return `${min}분`
}

/** "2024-03-15" → "2024년 3월 15일". 연도만 오면 연도만 */
export function formatReleaseDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number)
  if (!m) return `${y}년`
  if (!d) return `${y}년 ${m}월`
  return `${y}년 ${m}월 ${d}일`
}

export function releaseYear(date: string | undefined): string | undefined {
  return date?.slice(0, 4)
}

/** 곡 제목을 누르면 가는 곳: 앨범에서 그 곡을 표시해요. 앨범을 모르면 검색 */
export function albumHref(track: Track): string {
  return track.albumId
    ? `/album/${track.albumId}?song=${encodeURIComponent(track.id)}`
    : `/search?q=${encodeURIComponent(`${track.title} ${track.artistName}`)}`
}

/** 아티스트 이름을 누르면 가는 곳. 아이디를 모르면 이름으로 검색해요 */
export function artistHref(track: Pick<Track, "artistId" | "artistName">): string {
  return track.artistId
    ? `/artist/${track.artistId}`
    : `/search?q=${encodeURIComponent(track.artistName)}`
}
