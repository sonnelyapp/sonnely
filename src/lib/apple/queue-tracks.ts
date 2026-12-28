import { isPlayable, type PlayableTrack, type Track } from "@/lib/types"

/** Songs of the current queue by every id MusicKit may use for them, so covers and albums stay as they were */
export type KnownTracks = Map<string, Track>

export function rememberTrack(known: KnownTracks, track: PlayableTrack) {
  known.set(track.playParams.id, track)
  if (track.playParams.catalogId) known.set(track.playParams.catalogId, track)
  known.set(track.id, track)
  if (track.libraryId) known.set(track.libraryId, track)
}

/** The same song, also when one side is the library copy and the other the catalog one */
function isSameSong(a: Track, b: Track): boolean {
  if (a === b || a.id === b.id) return true
  const [left, right] = [a.playParams, b.playParams]
  if (!left || !right) return false
  return left.id === right.id || left.id === right.catalogId || left.catalogId === right.id
}

/**
 * Where a clicked song is among the playable songs of its list. index is -1 when it is not there.
 * position is the clicked row: ids alone would always find the first of two equal songs.
 */
export function findInList(track: Track, list: Track[], position?: number) {
  const playable = list.filter(isPlayable)
  const same = (other: Track) => isSameSong(other, track)
  const clicked = position !== undefined && list[position] != null && same(list[position]) && isPlayable(track)
  // Songs that cannot play are left out of the queue, so count only the playable ones before the row
  const index = clicked ? list.slice(0, position).filter(isPlayable).length : playable.findIndex(same)
  return { playable, index, repeated: index >= 0 && playable.filter(same).length > 1 }
}
