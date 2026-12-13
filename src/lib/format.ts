import { INTL_LOCALE, type Locale } from "./i18n/locale-script"
import type { Track } from "./types"

export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec))
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s.toString().padStart(2, "0")}`
}

/**
 * 앨범·플레이리스트 전체 길이: "1시간 12분", "38분" / "1 hour, 12 minutes", "38 minutes".
 * locale 기본값 ko 는 아직 말을 넘기지 않는 화면(앨범·플레이리스트·재생 화면)용이에요. 그 화면을 옮기면 없애요.
 */
export function formatTotalDuration(seconds: number, locale: Locale = "ko"): string {
  const min = Math.round(seconds / 60)
  const h = Math.floor(min / 60)
  const m = min % 60
  if (locale === "en") {
    const minutes = `${m} ${m === 1 ? "minute" : "minutes"}`
    if (h === 0) return minutes
    const hours = `${h} ${h === 1 ? "hour" : "hours"}`
    return m === 0 ? hours : `${hours}, ${minutes}`
  }
  if (min >= 60) return `${h}시간 ${m}분`
  return `${min}분`
}

/** "2024-03-15" → "2024년 3월 15일" / "March 15, 2024". 연도만 오면 연도만 (locale 기본값은 위와 같아요) */
export function formatReleaseDate(date: string, locale: Locale = "ko"): string {
  const [y, m, d] = date.split("-").map(Number)
  if (locale === "en") {
    if (!m) return String(y)
    const options: Intl.DateTimeFormatOptions = d
      ? { year: "numeric", month: "long", day: "numeric" }
      : { year: "numeric", month: "long" }
    return new Intl.DateTimeFormat(INTL_LOCALE.en, options).format(new Date(y, m - 1, d || 1))
  }
  if (!m) return `${y}년`
  if (!d) return `${y}년 ${m}월`
  return `${y}년 ${m}월 ${d}일`
}

/** 하루 중 시각 "02:00" (24시간) → "오전 2:00" / "2:00 AM" */
export function formatClockTime(at: string, locale: Locale): string {
  const [h, m] = at.split(":").map(Number)
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { hour: "numeric", minute: "2-digit" }).format(
    new Date(2000, 0, 1, h, m)
  )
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
