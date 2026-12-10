"use client"

import { useEffect, useId, useRef, useState } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { usePlayer } from "@/components/player/player-provider"
import { SettingsSheet } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { editPlaylist } from "@/lib/apple/library"
import { PLAYLIST_DESCRIPTION_MAX, PLAYLIST_NAME_MAX } from "@/lib/apple/playlist-limits"

const fieldClass =
  "w-full rounded-lg bg-muted px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"

/** 내 플레이리스트의 이름·설명을 바꾸는 창. 뜨자마자 열려요 */
export function EditPlaylistDialog({
  libraryId,
  name: initialName,
  description: initialDescription = "",
  onClose,
}: {
  libraryId: string
  name: string
  description?: string
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const { music, libraryChanged } = useAppleMusic()
  const { notify } = usePlayer()
  const [name, setName] = useState(initialName)
  const [description, setDescription] = useState(initialDescription)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const title = name.trim()
  const unchanged = title === initialName.trim() && description.trim() === initialDescription.trim()

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title || !music) return
    if (unchanged) {
      ref.current?.close()
      return
    }
    setSaving(true)
    try {
      await editPlaylist(music, libraryId, title, description)
      libraryChanged()
      notify("플레이리스트를 고쳤어요.")
      ref.current?.close()
    } catch (error) {
      console.error(error)
      notify("플레이리스트를 고치지 못했어요. 잠시 후 다시 해 주세요.")
      setSaving(false)
    }
  }

  return (
    <SettingsSheet ref={ref} id={id} title="플레이리스트 고치기" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3 px-3 pb-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="플레이리스트 이름"
          aria-label="플레이리스트 이름"
          maxLength={PLAYLIST_NAME_MAX}
          autoFocus
          className={`${fieldClass} h-11`}
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="설명 (없어도 돼요)"
          aria-label="플레이리스트 설명"
          maxLength={PLAYLIST_DESCRIPTION_MAX}
          rows={3}
          className={`${fieldClass} resize-none py-2.5`}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={() => ref.current?.close()}>
            취소
          </Button>
          <Button type="submit" size="lg" disabled={!title || saving}>
            {saving ? "저장하는 중…" : "저장"}
          </Button>
        </div>
      </form>
    </SettingsSheet>
  )
}
