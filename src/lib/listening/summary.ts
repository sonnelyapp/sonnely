import type { ListeningDay, ListeningRange } from "./types"

export function localDate(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function monthlyTotals(days: ListeningDay[], year: number) {
  const months = Array<number>(12).fill(0)
  for (const day of days) {
    if (day.date.startsWith(`${year}-`)) months[Number(day.date.slice(5, 7)) - 1] += day.ms
  }
  return months
}

export function summarizeListening(days: ListeningDay[], range: ListeningRange, now: Date) {
  const year = now.getFullYear()
  const month = now.getMonth()
  const monday = now.getDate() - (now.getDay() + 6) % 7
  const count = range === "week" ? 7 : range === "year" ? 12 : new Date(year, month + 1, 0).getDate()
  const dates = Array.from({ length: count }, (_, i) =>
    range === "year" ? new Date(year, i, 1) : new Date(year, month, (range === "week" ? monday : 1) + i)
  )
  const key = (date: string) => range === "year" ? date.slice(0, 7) : date
  const indices = new Map(dates.map((date, i) => [key(localDate(date)), i]))
  const bars = dates.map(date => ({ date, ms: 0 }))
  const songs = new Map<string, number>()
  let total = 0
  let subtotal = 0
  let since = ""
  for (const day of days) {
    if (day.ms <= 0) continue
    if (!since || day.date < since) since = day.date
    total += day.ms
    const index = indices.get(key(day.date))
    if (index === undefined) continue
    bars[index].ms += day.ms
    subtotal += day.ms
    for (const [id, ms] of Object.entries(day.songs)) songs.set(id, (songs.get(id) ?? 0) + ms)
  }
  const top = Array.from(songs, ([id, ms]) => ({ id, ms })).sort((a, b) => b.ms - a.ms).slice(0, 4)
  return { total, since, subtotal, bars, top }
}
