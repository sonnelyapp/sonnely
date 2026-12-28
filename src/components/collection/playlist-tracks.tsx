"use client"

import { useState } from "react"
import { GripVertical } from "lucide-react"

import { SelectBar } from "@/components/collection/select-bar"
import { usePlayer } from "@/components/player/player-context"
import { TrackRow } from "@/components/track/track-row"
import { allRowsSelected, selectAllRows, selectedTracks, toggleRow } from "@/lib/apple/track-selection"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { usePlaylistEdits } from "./use-playlist-edits"

export function PlaylistTracks({
  tracks,
  playlistId,
  editable,
  selecting,
  onSelectingEnd,
}: {
  tracks: Track[]
  playlistId: string
  editable: boolean
  selecting: boolean
  onSelectingEnd: (restoreFocus: boolean) => void
}) {
  const { notify, playOnRepeat } = usePlayer()
  const t = useT()
  const { items, listRef, canEdit, saving, dragIndex, remove, handleEvents } = usePlaylistEdits(
    tracks,
    playlistId,
    editable
  )
  const queue = items.map((it) => it.track)

  // Picked rows (not song ids: a song can be in the list twice). Cleared when the list changes or the mode ends
  const rowsSignature = items.map((it) => `${it.key}:${it.track.libraryId ?? it.track.id}`).join("|")
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => new Set())
  const [pickedFrom, setPickedFrom] = useState(rowsSignature)
  if (pickedFrom !== rowsSignature || (!selecting && picked.size > 0)) {
    setPickedFrom(rowsSignature)
    setPicked(new Set())
  }
  const allPicked = allRowsSelected(items, picked)

  const playPicked = () => {
    const songs = selectedTracks(items, picked)
    // When playback can't start the player shows why, and the picks stay
    if (songs.length === 0 || !playOnRepeat(songs)) return
    notify(t.collection.repeatStarted(songs.length))
    onSelectingEnd(false)
  }

  return (
    <>
      <ol ref={listRef} className={cn("flex flex-col", saving && "cursor-progress")}>
        {items.map((it, i) => (
          <TrackRow
            key={it.key}
            track={it.track}
            queue={queue}
            position={i}
            dragging={dragIndex === i}
            selection={
              selecting
                ? { checked: picked.has(it.key), onToggle: () => setPicked((rows) => toggleRow(rows, it.key)) }
                : undefined
            }
            onRemoveFromPlaylist={canEdit ? () => remove(i) : undefined}
            handle={
              canEdit ? (
                <button
                  type="button"
                  data-handle
                  aria-label={t.library.reorder(it.track.title)}
                  // Keep the handle focused while saving.
                  aria-disabled={saving || undefined}
                  {...handleEvents(i)}
                  className={cn(
                    "-mr-2 -ml-1 grid h-8 w-5 shrink-0 cursor-grab touch-none place-items-center rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-disabled:cursor-progress [&_svg]:size-4",
                    "md:opacity-0 md:group-hover/track:opacity-100 md:focus-visible:opacity-100",
                    dragIndex === i && "cursor-grabbing opacity-100!"
                  )}
                >
                  <GripVertical />
                </button>
              ) : undefined
            }
          />
        ))}
      </ol>
      {selecting && (
        <SelectBar
          count={selectedTracks(items, picked).length}
          allSelected={allPicked}
          onToggleAll={() => setPicked(allPicked ? new Set() : selectAllRows(items))}
          onCancel={onSelectingEnd}
          onPlay={playPicked}
        />
      )}
    </>
  )
}
