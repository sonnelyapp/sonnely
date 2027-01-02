"use client"

import { useEffect, useId, useRef, useState } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { usePlayer } from "@/components/player/player-context"
import { SettingsSheet } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { createPlaylist } from "@/lib/apple/library"
import { PLAYLIST_NAME_MAX } from "@/lib/apple/playlist-limits"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"

/** 이름을 적고 만들면 tracks 를 담은 새 플레이리스트가 내 보관함에 생겨요. 뜨자마자 열려요 */
export function NewPlaylistDialog({ tracks, onClose }: { tracks: Track[]; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const { music, libraryChanged } = useAppleMusic()
  const { notify } = usePlayer()
  const t = useT().library
  const [name, setName] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const title = name.trim()
    if (!title || !music) return
    setSaving(true)
    try {
      await createPlaylist(music, title, tracks)
      libraryChanged()
      notify(t.createdPlaylist(title))
      ref.current?.close()
    } catch (error) {
      console.error(error)
      notify(t.createFailed)
      setSaving(false)
    }
  }

  return (
    <SettingsSheet ref={ref} id={id} title={t.newPlaylist} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4 px-3 pb-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.playlistName}
          aria-label={t.playlistName}
          maxLength={PLAYLIST_NAME_MAX}
          autoFocus
          className="h-11 w-full rounded-xl bg-muted px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={() => ref.current?.close()}>
            {t.cancel}
          </Button>
          <Button type="submit" size="lg" disabled={!name.trim() || saving}>
            {saving ? t.creating : t.create}
          </Button>
        </div>
      </form>
    </SettingsSheet>
  )
}
