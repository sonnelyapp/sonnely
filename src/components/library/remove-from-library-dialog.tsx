"use client"

import { useEffect, useId, useRef, useState } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { usePlayer } from "@/components/player/player-provider"
import { SettingsSheet } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { removeTrackFromLibrary } from "@/lib/apple/library"
import type { Track } from "@/lib/types"

/** 곡을 보관함에서 지울지 한 번 더 물어봐요. 뜨자마자 열려요 */
export function RemoveFromLibraryDialog({ track, onClose }: { track: Track; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const { music, libraryChanged } = useAppleMusic()
  const { notify } = usePlayer()
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const remove = async () => {
    if (!music) return
    setRemoving(true)
    try {
      await removeTrackFromLibrary(music, track)
      libraryChanged()
      notify("보관함에서 삭제했어요.")
      ref.current?.close()
    } catch (error) {
      console.error(error)
      notify("보관함에서 삭제하지 못했어요. 잠시 후 다시 해 주세요.")
      setRemoving(false)
    }
  }

  return (
    <SettingsSheet ref={ref} id={id} title="보관함에서 삭제" onClose={onClose}>
      <div className="flex flex-col gap-4 px-3 pb-2">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{track.title}</span>
          {" — "}
          {track.artistName}
          <br />
          Apple Music 보관함에서 지워요. 같은 Apple ID를 쓰는 다른 기기에서도 사라져요.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={() => ref.current?.close()}>
            취소
          </Button>
          <Button type="button" variant="destructive" size="lg" disabled={removing} onClick={() => void remove()}>
            {removing ? "삭제하는 중…" : "삭제"}
          </Button>
        </div>
      </div>
    </SettingsSheet>
  )
}
