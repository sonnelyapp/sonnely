"use client"

import { useEffect, useState } from "react"
import { Check, Plus } from "lucide-react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { usePlayer } from "@/components/player/player-provider"
import { addToLibrary, isInLibrary } from "@/lib/apple/library"
import { cn } from "@/lib/utils"

/**
 * 앨범·플레이리스트 머리의 "보관함에 추가" 버튼. 연결했을 때만 보여요.
 * 이미 있으면 "보관함에 있음"으로 바뀌어요.
 */
export function AddToLibraryButton({
  kind,
  id,
  className,
}: {
  kind: "albums" | "playlists"
  id: string
  className?: string
}) {
  const { music, authorized, libraryVersion, libraryChanged } = useAppleMusic()
  const { notify } = usePlayer()
  // 어떤 항목·보관함 상태에 대한 답인지 같이 들고 있어서, 바뀌면 다시 물어보는 동안 "확인 중"이 돼요
  const [result, setResult] = useState<{ key: string; inLibrary: boolean } | null>(null)
  const [saving, setSaving] = useState(false)
  // 방금 담은 항목. 보관함 반영이 늦어 다시 물어봤을 때 "없음"이 와도 담긴 걸로 보여요
  const [added, setAdded] = useState<string | null>(null)
  const item = `${kind}:${id}`
  const key = `${item}:${libraryVersion}`

  useEffect(() => {
    if (!music || !authorized) return
    let cancelled = false
    isInLibrary(music, kind, id).then(
      (inLibrary) => !cancelled && setResult({ key, inLibrary }),
      () => !cancelled && setResult({ key, inLibrary: false })
    )
    return () => {
      cancelled = true
    }
  }, [music, authorized, kind, id, key])

  if (!authorized || !music) return null

  const inLibrary = added === item || (result?.key === key ? result.inLibrary : null)

  const add = async () => {
    setSaving(true)
    try {
      await addToLibrary(music, kind, id)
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

  return (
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
  )
}
