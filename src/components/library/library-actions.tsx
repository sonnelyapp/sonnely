"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Menu } from "@base-ui/react/menu"
import { Check, Ellipsis, Pencil, Plus, Trash2 } from "lucide-react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { EditPlaylistDialog } from "@/components/library/edit-playlist-dialog"
import { RemoveFromLibraryDialog } from "@/components/library/remove-from-library-dialog"
import { usePlayer } from "@/components/player/player-provider"
import { menuItemClass, menuPopupClass } from "@/components/track/track-menu"
import {
  addToLibrary,
  type CollectionRef,
  isInLibrary,
  removeCollectionFromLibrary,
  wasRemovedFromLibraryId,
} from "@/lib/apple/library"
import { cn } from "@/lib/utils"

export type LibraryTarget = CollectionRef & {
  /** 보관함에서 지울 수 있는지 ("즐겨찾는 노래" 플레이리스트는 못 지워요) */
  canDelete?: boolean
  /** 내가 만든 플레이리스트 (지우면 되돌릴 수 없어요) */
  ownPlaylist?: boolean
}

const NOTE_ALBUM = "앨범에 담긴 곡도 보관함에서 같이 지워요. 같은 Apple ID를 쓰는 다른 기기에서도 사라져요."
const NOTE_OWN_PLAYLIST =
  "직접 만든 플레이리스트라 지우면 되돌릴 수 없어요. 같은 Apple ID를 쓰는 다른 기기에서도 사라져요."

/**
 * 앨범·플레이리스트 머리의 보관함 버튼. 연결했을 때만 보여요.
 * - 카탈로그 화면: "보관함에 추가" (이미 있으면 "보관함에 있음")
 * - 내가 만든 플레이리스트면 ⋯ 메뉴에 "이름·설명 바꾸기"
 * - 보관함에 있으면 ⋯ 메뉴에 "보관함에서 삭제". 보관함 화면에서 지우면 보관함 목록으로 돌아가요.
 */
export function LibraryActions({
  target,
  name,
  detail,
  description,
  className,
}: {
  target: LibraryTarget
  name: string
  detail?: string
  /** 지금 설명 (이름·설명 바꾸기 창에 미리 채워요) */
  description?: string
  className?: string
}) {
  const { music, authorized, libraryVersion, libraryChanged } = useAppleMusic()
  const { notify } = usePlayer()
  const router = useRouter()
  const { kind, catalogId, libraryId } = target
  // 어떤 항목·보관함 상태에 대한 답인지 같이 들고 있어서, 바뀌면 다시 물어보는 동안 "확인 중"이 돼요
  const [result, setResult] = useState<{ key: string; inLibrary: boolean } | null>(null)
  const [saving, setSaving] = useState(false)
  // 방금 담은 항목. 보관함 반영이 늦어 다시 물어봤을 때 "없음"이 와도 담긴 걸로 보여요
  const [added, setAdded] = useState<string | null>(null)
  const [removing, setRemoving] = useState(false)
  const [editing, setEditing] = useState(false)
  /** 메뉴가 다 닫힌 뒤에 열 창 (메뉴가 포커스를 되돌리며 창을 덮지 않게) */
  const afterClose = useRef<"remove" | "edit" | null>(null)
  const item = `${kind}:${catalogId ?? libraryId}`
  const key = `${item}:${libraryVersion}`

  useEffect(() => {
    // 보관함 화면은 이미 보관함에 있어서 물어볼 필요가 없어요
    if (!music || !authorized || libraryId || !catalogId) return
    let cancelled = false
    isInLibrary(music, kind, catalogId).then(
      (inLibrary) => !cancelled && setResult({ key, inLibrary }),
      () => !cancelled && setResult({ key, inLibrary: false })
    )
    return () => {
      cancelled = true
    }
  }, [music, authorized, kind, catalogId, libraryId, key])

  if (!authorized || !music) return null

  const inLibrary = libraryId
    ? !wasRemovedFromLibraryId(libraryId)
    : added === item || (result?.key === key ? result.inLibrary : null)

  const add = async () => {
    if (!catalogId) return
    setSaving(true)
    try {
      await addToLibrary(music, kind, catalogId)
      setAdded(item)
      libraryChanged()
      notify(kind === "albums" ? "앨범을 보관함에 추가했어요." : "플레이리스트를 보관함에 추가했어요.")
    } catch (error) {
      console.error(error)
      notify("Apple Music에 반영하지 못했어요. 잠시 후 다시 해 주세요.")
    } finally {
      setSaving(false)
    }
  }

  const note = kind === "albums" ? NOTE_ALBUM : target.ownPlaylist ? NOTE_OWN_PLAYLIST : undefined
  const canRemove = inLibrary === true && target.canDelete !== false
  // 이름은 내가 만든 보관함 플레이리스트만 바꿀 수 있어요
  const canEdit = kind === "playlists" && !!libraryId && !!target.ownPlaylist && inLibrary === true

  return (
    <>
      {!libraryId && catalogId && (
        <button
          type="button"
          onClick={() => void add()}
          disabled={inLibrary !== false || saving}
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-full bg-muted px-4 text-sm font-semibold transition-colors hover:bg-muted-foreground/20 disabled:hover:bg-muted [&_svg]:size-4",
            inLibrary === null && "opacity-60",
            className
          )}
        >
          {inLibrary ? (
            <>
              <Check />
              보관함에 있음
            </>
          ) : (
            <>
              <Plus />
              {saving ? "추가하는 중…" : "보관함에 추가"}
            </>
          )}
        </button>
      )}

      {(canRemove || canEdit) && (
        <Menu.Root
          onOpenChangeComplete={(open) => {
            if (open || !afterClose.current) return
            if (afterClose.current === "edit") setEditing(true)
            else setRemoving(true)
            afterClose.current = null
          }}
        >
          <Menu.Trigger
            aria-label={`${kind === "albums" ? "앨범" : "플레이리스트"} 더 보기`}
            className="grid size-10 place-items-center rounded-full bg-muted text-foreground outline-none transition-colors hover:bg-muted-foreground/20 focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4"
          >
            <Ellipsis />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner side="bottom" align="start" sideOffset={4} collisionPadding={8} className="z-50">
              <Menu.Popup className={menuPopupClass}>
                {canEdit && (
                  <Menu.Item
                    className={menuItemClass}
                    onClick={() => {
                      afterClose.current = "edit"
                    }}
                  >
                    <Pencil />
                    이름·설명 바꾸기
                  </Menu.Item>
                )}
                {canRemove && (
                  <Menu.Item
                    className={menuItemClass}
                    onClick={() => {
                      afterClose.current = "remove"
                    }}
                  >
                    <Trash2 />
                    보관함에서 삭제
                  </Menu.Item>
                )}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )}

      {editing && libraryId && (
        <EditPlaylistDialog
          libraryId={libraryId}
          name={name}
          description={description}
          onClose={() => setEditing(false)}
        />
      )}

      {removing && (
        <RemoveFromLibraryDialog
          name={name}
          detail={detail}
          note={note}
          remove={(mk) => removeCollectionFromLibrary(mk, target)}
          onClose={() => setRemoving(false)}
          onRemoved={() => {
            setAdded(null)
            // 보관함 화면은 지운 뒤 더는 열 수 없어서 보관함 목록으로 돌아가요
            if (libraryId) router.replace(`/library?tab=${kind}`)
          }}
        />
      )}
    </>
  )
}
