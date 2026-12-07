"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"

import { PLAYLIST_TITLE_MAX } from "@/lib/playlist-limits"
import { createPlaylist } from "@/lib/playlists/actions"

const ERRORS = {
  login: "로그인이 필요해요.",
  invalid: "이름을 1~60자로 적어 주세요.",
  limit: "플레이리스트는 100개까지 만들 수 있어요.",
  failed: "만들지 못했어요. 잠시 후 다시 시도해 주세요.",
} as const

/** 보관함의 "새 플레이리스트" 버튼: 이름을 적으면 만들고 바로 그 페이지로 가요 */
export function NewPlaylistButton() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground"
      >
        <Plus className="size-4" />새 플레이리스트
      </button>
    )
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const name = title.trim()
    if (!name) return
    setError(null)
    startTransition(async () => {
      const r = await createPlaylist(name)
      if (!r.ok) return setError(ERRORS[r.error])
      setOpen(false)
      setTitle("")
      router.push(`/playlist/${r.id}`)
    })
  }

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-2 sm:w-auto">
      <div className="flex gap-2">
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={PLAYLIST_TITLE_MAX}
          placeholder="플레이리스트 이름"
          aria-label="플레이리스트 이름"
          className="h-10 min-w-0 flex-1 rounded-full border border-input bg-transparent px-4 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-64"
        />
        <button
          type="submit"
          disabled={pending || !title.trim()}
          className="inline-flex h-10 shrink-0 items-center rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          만들기
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false)
            setTitle("")
            setError(null)
          }}
          className="inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          취소
        </button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </form>
  )
}
