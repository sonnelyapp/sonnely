"use client"

import { useEffect, useId, useRef, useState } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { usePlayer } from "@/components/player/player-provider"
import { SettingsSheet } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { createPlaylist } from "@/lib/apple/library"
import { PLAYLIST_NAME_MAX } from "@/lib/apple/playlist-limits"
import type { Track } from "@/lib/types"

/** 이름을 적고 만들면 tracks 를 담은 새 플레이리스트가 내 보관함에 생겨요. 뜨자마자 열려요 */
export function NewPlaylistDialog({ tracks, onClose }: { tracks: Track[]; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const { music, libraryChanged } = useAppleMusic()
  const { notify } = usePlayer()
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
      notify(`'${title}' 플레이리스트를 만들었어요.`)
      ref.current?.close()
    } catch (error) {
      console.error(error)
      notify("플레이리스트를 만들지 못했어요.")
      setSaving(false)
    }
  }

  return (
    <SettingsSheet ref={ref} id={id} title="새 플레이리스트" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4 px-3 pb-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="플레이리스트 이름"
          aria-label="플레이리스트 이름"
          maxLength={PLAYLIST_NAME_MAX}
          autoFocus
          className="h-11 w-full rounded-lg bg-muted px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={() => ref.current?.close()}>
            취소
          </Button>
          <Button type="submit" size="lg" disabled={!name.trim() || saving}>
            {saving ? "만드는 중…" : "만들기"}
          </Button>
        </div>
      </form>
    </SettingsSheet>
  )
}
