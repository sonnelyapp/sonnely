"use client"

import { useEffect, useId, useRef, useState } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { usePlayer } from "@/components/player/player-provider"
import { SettingsSheet } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { MeApiError } from "@/lib/apple/me-client"
import type { MusicKitInstance } from "@/lib/apple/musickit-client"
import { useT } from "@/lib/i18n/locale"

/** 곡·앨범·플레이리스트를 보관함에서 지울지 한 번 더 물어봐요. 뜨자마자 열려요 */
export function RemoveFromLibraryDialog({
  name,
  detail,
  note,
  remove,
  onClose,
  onRemoved,
}: {
  /** 지울 것의 이름 (곡 제목, 앨범·플레이리스트 이름) */
  name: string
  /** 이름 옆에 붙는 아티스트 같은 것 */
  detail?: string
  note?: string
  remove: (music: MusicKitInstance) => Promise<void>
  onClose: () => void
  /** 다 지운 뒤 할 일 (보관함 화면이면 보관함 목록으로 돌아가기 같은) */
  onRemoved?: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const { music, libraryChanged } = useAppleMusic()
  const { notify } = usePlayer()
  const t = useT().library
  const [removing, setRemoving] = useState(false)
  const bodyNote = note ?? t.removeNote

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const run = async () => {
    if (!music) return
    setRemoving(true)
    try {
      await remove(music)
      libraryChanged()
      notify(t.removed)
      ref.current?.close()
      onRemoved?.()
    } catch (error) {
      console.error(error)
      // 앨범은 곡을 하나씩 지우다 멈췄을 수 있어서, 보관함 목록을 새로 받아 둬요
      libraryChanged()
      const message =
        error instanceof MeApiError && !error.guarded && (error.status === 401 || error.status === 403)
          ? t.removeReconnect
          : t.removeFailed
      notify(message)
      setRemoving(false)
    }
  }

  return (
    <SettingsSheet ref={ref} id={id} title={t.removeTitle} onClose={onClose}>
      <div className="flex flex-col gap-4 px-3 pb-2">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{name}</span>
          {detail && ` — ${detail}`}
          <br />
          {bodyNote}
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={() => ref.current?.close()}>
            {t.cancel}
          </Button>
          <Button type="button" variant="destructive" size="lg" disabled={removing} onClick={() => void run()}>
            {removing ? t.removing : t.remove}
          </Button>
        </div>
      </div>
    </SettingsSheet>
  )
}
