import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { usePlayer } from "@/components/player/player-context"
import { editPlaylistTracks, PlaylistChangedError } from "@/lib/apple/library"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"

// "from" indexes the last saved order. The key stays stable across saves to preserve focus.
type Item = { track: Track; from: number; key: number }

const itemsOf = (tracks: Track[]): Item[] => tracks.map((track, from) => ({ track, from, key: from }))
const signatureOf = (tracks: Track[]) => tracks.map((t) => t.libraryId ?? t.id).join("|")

const KEY_SAVE_DELAY_MS = 700

function moved(list: Item[], index: number, to: number) {
  const next = list.slice()
  const [item] = next.splice(index, 1)
  next.splice(to, 0, item)
  return next
}

function middle(el: Element) {
  const rect = el.getBoundingClientRect()
  return rect.top + rect.height / 2
}

/**
 * Reorders and removes songs in the user's own playlist. Changes show right away and go back if Apple refuses them.
 * "from" numbers only make sense together with the saved list they came from. Mixing the two could drop a song from
 * the real playlist, so delayed work always reads both from `latest`.
 */
export function usePlaylistEdits(tracks: Track[], playlistId: string, editable: boolean) {
  const { music, libraryChanged } = useAppleMusic()
  const { notify } = usePlayer()
  const t = useT().library
  const [saved, setSaved] = useState(tracks)
  const [items, setItems] = useState(() => itemsOf(tracks))
  const [prevSignature, setPrevSignature] = useState(() => signatureOf(tracks))
  const [saving, setSaving] = useState(false)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const keyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Keep row keys and pending moves when a refresh echoes the last save.
  const signature = signatureOf(tracks)
  if (signature !== prevSignature) {
    setPrevSignature(signature)
    if (signature !== signatureOf(saved)) {
      setSaved(tracks)
      setItems(itemsOf(tracks))
      // The dragged index may point outside the new list
      setDragIndex(null)
    }
  }

  // Rows without a library id cannot be matched with Apple's list
  const canEdit = editable && music !== null && saved.every((t) => t.libraryId)

  const cancelKeySave = () => {
    if (keyTimer.current) clearTimeout(keyTimer.current)
    keyTimer.current = null
  }

  const save = async (next: Item[], removed: boolean) => {
    if (!music) return
    const order = next.map((it) => it.from)
    if (order.length === saved.length && order.every((from, i) => from === i)) return
    setSaving(true)
    try {
      await editPlaylistTracks(
        music,
        playlistId,
        saved.map((t) => t.libraryId as string),
        order
      )
      const nextTracks = next.map((it) => it.track)
      setSaved(nextTracks)
      setItems(next.map((it, from) => ({ ...it, from })))
      if (removed) notify(t.removedFromPlaylist)
      libraryChanged()
    } catch (error) {
      console.error(error)
      setItems(itemsOf(latest.current.saved))
      if (error instanceof PlaylistChangedError) {
        notify(t.playlistChanged)
        libraryChanged()
      } else {
        notify(t.editFailed)
      }
    } finally {
      setSaving(false)
    }
  }

  const latest = useRef({ items, saved, save })
  useEffect(() => {
    latest.current = { items, saved, save }
  })
  const saveLatest = () => void latest.current.save(latest.current.items, false)

  const remove = (index: number) => {
    if (saving) return
    // A removal also commits pending keyboard moves.
    cancelKeySave()
    const next = items.filter((_, i) => i !== index)
    setItems(next)
    void save(next, true)
  }

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>, index: number) => {
    if (saving || event.button !== 0) return
    event.preventDefault()
    // Releasing the handle commits any pending keyboard moves.
    cancelKeySave()
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragIndex(index)
  }

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (dragIndex === null || saving) return
    const rows = listRef.current?.children
    if (!rows) return
    let index = dragIndex
    const y = event.clientY
    while (index > 0 && y < middle(rows[index - 1])) index--
    while (index < rows.length - 1 && y > middle(rows[index + 1])) index++
    if (index === dragIndex) return
    setItems((list) => moved(list, dragIndex, index))
    setDragIndex(index)
  }

  const onPointerUp = () => {
    if (dragIndex === null) return
    setDragIndex(null)
    if (saving) return
    saveLatest()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const to = event.key === "ArrowUp" ? index - 1 : event.key === "ArrowDown" ? index + 1 : null
    if (to === null || saving) return
    event.preventDefault()
    if (to < 0 || to >= items.length) return
    setItems((list) => moved(list, index, to))
    requestAnimationFrame(() => {
      listRef.current?.children[to]?.querySelector<HTMLButtonElement>("[data-handle]")?.focus()
    })
    cancelKeySave()
    keyTimer.current = setTimeout(saveLatest, KEY_SAVE_DELAY_MS)
  }

  const handleEvents = (index: number) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => onPointerDown(event, index),
    onPointerMove,
    onPointerUp,
    onPointerCancel: onPointerUp,
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => onKeyDown(event, index),
  })

  return { items, listRef, canEdit, saving, dragIndex, remove, handleEvents }
}
