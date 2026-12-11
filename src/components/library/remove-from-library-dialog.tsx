"use client"

import { useEffect, useId, useRef, useState } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { usePlayer } from "@/components/player/player-provider"
import { SettingsSheet } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { MeApiError } from "@/lib/apple/me-client"
import type { MusicKitInstance } from "@/lib/apple/musickit-client"

/** 곡·앨범·플레이리스트를 보관함에서 지울지 한 번 더 물어봐요. 뜨자마자 열려요 */
export function RemoveFromLibraryDialog({
  name,
  detail,
  note = "Apple Music 보관함에서 지워요. 같은 Apple ID를 쓰는 다른 기기에서도 사라져요.",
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
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const run = async () => {
    if (!music) return
    setRemoving(true)
    try {
      await remove(music)
      libraryChanged()
      notify("보관함에서 삭제했어요.")
      ref.current?.close()
      onRemoved?.()
    } catch (error) {
      console.error(error)
      // 앨범은 곡을 하나씩 지우다 멈췄을 수 있어서, 보관함 목록을 새로 받아 둬요
      libraryChanged()
      const message =
        error instanceof MeApiError && (error.status === 401 || error.status === 403)
          ? "Apple Music 연결을 다시 한 뒤 삭제해 주세요."
          : "보관함에서 삭제하지 못했어요. 잠시 후 다시 해 주세요."
      notify(message)
      setRemoving(false)
    }
  }

  return (
    <SettingsSheet ref={ref} id={id} title="보관함에서 삭제" onClose={onClose}>
      <div className="flex flex-col gap-4 px-3 pb-2">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{name}</span>
          {detail && ` — ${detail}`}
          <br />
          {note}
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={() => ref.current?.close()}>
            취소
          </Button>
          <Button type="button" variant="destructive" size="lg" disabled={removing} onClick={() => void run()}>
            {removing ? "삭제하는 중…" : "삭제"}
          </Button>
        </div>
      </div>
    </SettingsSheet>
  )
}
