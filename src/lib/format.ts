export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec))
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s.toString().padStart(2, "0")}`
}

/** 12345 → "1.2만", 980 → "980" */
export function formatCount(n: number): string {
  if (n >= 100_000_000) return `${trimZero(n / 100_000_000)}억`
  if (n >= 10_000) return `${trimZero(n / 10_000)}만`
  if (n >= 1_000) return `${trimZero(n / 1_000)}천`
  return n.toLocaleString("ko-KR")
}

function trimZero(n: number): string {
  return n.toFixed(1).replace(/\.0$/, "")
}

export function timeAgo(iso: string, now: number = Date.now()): string {
  const diffMin = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000))
  if (diffMin < 1) return "방금 전"
  if (diffMin < 60) return `${diffMin}분 전`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour}시간 전`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 30) return `${diffDay}일 전`
  return `${Math.floor(diffDay / 30)}달 전`
}
