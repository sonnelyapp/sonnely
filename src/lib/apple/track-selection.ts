import { isPlayable, type Track } from "../types"

// Selection is tracked per row, not per song id: a playlist can hold the same song twice
export type SelectableRow = { key: number; track: Track }

export function toggleRow(selected: ReadonlySet<number>, key: number): Set<number> {
  const next = new Set(selected)
  if (!next.delete(key)) next.add(key)
  return next
}

/** Every row that can be played */
export function selectAllRows(rows: readonly SelectableRow[]): Set<number> {
  return new Set(rows.filter((row) => isPlayable(row.track)).map((row) => row.key))
}

export function allRowsSelected(rows: readonly SelectableRow[], selected: ReadonlySet<number>): boolean {
  const playable = rows.filter((row) => isPlayable(row.track))
  return playable.length > 0 && playable.every((row) => selected.has(row.key))
}

/** Selected songs in list order, not in the order they were checked */
export function selectedTracks(rows: readonly SelectableRow[], selected: ReadonlySet<number>): Track[] {
  return rows.filter((row) => selected.has(row.key) && isPlayable(row.track)).map((row) => row.track)
}
