import type { RecapYear } from "./recap"

type Area = {
  width: number
  height: number
  /** Smallest space between two columns */
  gap: number
  /** Columns that start inside this width stand below the heading, so they may only be this tall */
  under?: { width: number; height: number }
}

export type ColumnFit = {
  /** Tile size including the gap to the next tile, in the unit of the area */
  pitch: number
  /** Tiles side by side in one column */
  perRow: number
  /** Rows of the tallest column */
  rows: number
}

const MAX_PER_ROW = 10
const MAX_PITCH = 4.8

/** The biggest tiles that keep every column inside the area. Columns are spread from edge to edge */
export function fitColumns(counts: number[], { width, height, gap, under }: Area): ColumnFit {
  const n = counts.length
  let best: ColumnFit = { pitch: 0, perRow: 1, rows: 1 }
  for (let perRow = 1; perRow <= MAX_PER_ROW; perRow++) {
    let pitch = Math.min(MAX_PITCH, (width - (n - 1) * gap) / (n * perRow))
    const step = n > 1 ? (width - pitch * perRow) / (n - 1) : 0
    counts.forEach((count, i) => {
      if (count === 0) return
      const low = under !== undefined && n > 1 && i * step < under.width
      pitch = Math.min(pitch, (low ? under.height : height) / Math.ceil(count / perRow))
    })
    if (pitch > best.pitch) best = { pitch, perRow, rows: Math.ceil(Math.max(...counts) / perRow) }
  }
  return best
}

/** Which columns get their year below: the ends and round years between them, or all when there are few */
export function labeledYears(years: RecapYear[]): Set<number> {
  const last = years.length - 1
  return new Set(
    years.flatMap(({ year }, i) => {
      const round = year % 5 === 0 && i >= 3 && i <= last - 3
      return last < 8 || i === 0 || i === last || round ? year : []
    })
  )
}

/** The two years with the most songs. The later year wins a tie */
export function busiestYears(years: RecapYear[]): { first: number | null; second: number | null } {
  const latestWith = (count: number) => (count > 0 ? years.findLast((y) => y.songs.length === count)?.year : null) ?? null
  const counts = years.map((y) => y.songs.length)
  const most = Math.max(0, ...counts)
  return { first: latestWith(most), second: latestWith(Math.max(0, ...counts.filter((c) => c < most))) }
}
