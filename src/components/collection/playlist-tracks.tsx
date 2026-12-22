"use client"

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { GripVertical } from "lucide-react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { SelectBar } from "@/components/collection/select-bar"
import { usePlayer } from "@/components/player/player-provider"
import { TrackRow } from "@/components/track/track-row"
import { editPlaylistTracks, PlaylistChangedError } from "@/lib/apple/library"
import { allRowsSelected, selectAllRows, selectedTracks, toggleRow } from "@/lib/apple/track-selection"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"

/**
 * 화면의 한 줄: 곡, Apple 쪽 목록에서의 자리(저장할 때 새 순서를 이 자리 번호로 보내요),
 * 줄 key(저장해도 그대로라 방향키로 옮기던 손잡이의 초점이 안 풀려요)
 */
type Item = { track: Track; from: number; key: number }

const itemsOf = (tracks: Track[]): Item[] => tracks.map((track, from) => ({ track, from, key: from }))
const signatureOf = (tracks: Track[]) => tracks.map((t) => t.libraryId ?? t.id).join("|")

/** 방향키로 옮길 때는 잠깐 모았다가 한 번에 저장해요 */
const KEY_SAVE_DELAY_MS = 700

/**
 * 플레이리스트 곡 목록. 내 플레이리스트(editable)면
 * - 줄 앞 손잡이를 끌거나(위·아래 방향키도 돼요) 순서를 바꾸고
 * - ⋯ 메뉴 "이 플레이리스트에서 빼기"로 곡을 뺄 수 있어요.
 * 곡 고르기 모드(selecting)에서는 줄을 골라 그 곡만 반복 재생해요.
 * 바꾸면 바로 화면에 보이고, Apple 쪽 저장이 실패하면 원래대로 돌아가요.
 */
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
  const { music, libraryChanged } = useAppleMusic()
  const { notify, playOnRepeat } = usePlayer()
  const t = useT()
  /** Apple 쪽에 저장돼 있는 목록 (마지막으로 받거나 저장한 것) */
  const [saved, setSaved] = useState(tracks)
  const [items, setItems] = useState(() => itemsOf(tracks))
  const [prevSignature, setPrevSignature] = useState(() => signatureOf(tracks))
  const [saving, setSaving] = useState(false)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const listRef = useRef<HTMLOListElement>(null)
  /** 손을 뗄 때 저장할 최신 목록 */
  const itemsRef = useRef(items)
  useEffect(() => {
    itemsRef.current = items
  })
  const keyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 새로 불러온 목록이 오면 그걸로 맞춰요.
  // 같은 목록으로 다시 그려지거나, 방금 저장한 목록과 같으면 줄을 새로 만들지 않아요 (옮기던 순서·손잡이 초점 유지)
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

  // 보관함 곡(i.xxx)이 아닌 줄이 있으면 Apple 쪽 목록과 맞춰 볼 수 없어서 고치지 않아요
  const canEdit = editable && music !== null && saved.every((t) => t.libraryId)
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
      if (removed) notify(t.library.removedFromPlaylist)
      libraryChanged()
    } catch (error) {
      console.error(error)
      setItems(itemsOf(saved))
      if (error instanceof PlaylistChangedError) {
        notify(t.library.playlistChanged)
        libraryChanged()
      } else {
        notify(t.library.editFailed)
      }
    } finally {
      setSaving(false)
    }
  }

  const remove = (index: number) => {
    if (saving) return
    // 방향키로 옮겨 두고 아직 저장 안 한 것도 같이 저장돼요 (from 자리 번호를 그대로 들고 있어서)
    if (keyTimer.current) clearTimeout(keyTimer.current)
    const next = items.filter((_, i) => i !== index)
    setItems(next)
    void save(next, true)
  }

  /** index 줄을 to 자리로 옮긴 새 목록 */
  const moved = (list: Item[], index: number, to: number) => {
    const next = list.slice()
    const [item] = next.splice(index, 1)
    next.splice(to, 0, item)
    return next
  }

  // 끌기: 손잡이를 누른 채 위아래로 움직이면, 옆 줄의 가운데를 넘을 때마다 한 칸씩 자리를 바꿔요
  const onPointerDown = (event: PointerEvent<HTMLButtonElement>, index: number) => {
    if (saving || event.button !== 0) return
    event.preventDefault()
    // A pending keyboard save must not run while dragging; releasing the handle saves the latest order
    if (keyTimer.current) {
      clearTimeout(keyTimer.current)
      keyTimer.current = null
    }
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
    void save(itemsRef.current, false)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const to = event.key === "ArrowUp" ? index - 1 : event.key === "ArrowDown" ? index + 1 : null
    if (to === null || saving) return
    event.preventDefault()
    if (to < 0 || to >= items.length) return
    setItems((list) => moved(list, index, to))
    // 옮긴 줄의 손잡이에 초점을 그대로 둬요
    requestAnimationFrame(() => {
      listRef.current?.children[to]?.querySelector<HTMLButtonElement>("[data-handle]")?.focus()
    })
    if (keyTimer.current) clearTimeout(keyTimer.current)
    keyTimer.current = setTimeout(() => void save(itemsRef.current, false), KEY_SAVE_DELAY_MS)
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
                  // disabled 로 막으면 저장하는 동안 초점이 풀려요. 저장 중에는 손잡이가 입력을 무시해요
                  aria-disabled={saving || undefined}
                  onPointerDown={(e) => onPointerDown(e, i)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  onKeyDown={(e) => onKeyDown(e, i)}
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

function middle(el: Element) {
  const rect = el.getBoundingClientRect()
  return rect.top + rect.height / 2
}
