"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Pencil, Trash2, X } from "lucide-react"

import { PLAYLIST_DESCRIPTION_MAX, PLAYLIST_TITLE_MAX } from "@/lib/playlist-limits"
import { deletePlaylist, setPlaylistTrack, updatePlaylist } from "@/lib/playlists/actions"

const inputClass =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
const ghostButton =
  "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-50"

/** 만든 사람에게만 보이는 수정·삭제 버튼과 수정 폼 */
export function PlaylistOwnerTools({
  id,
  title,
  description,
  isPublic,
}: {
  id: string
  title: string
  description?: string
  isPublic: boolean
}) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ title, description: description ?? "", isPublic })
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function save(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const r = await updatePlaylist(id, form)
      if (!r.ok) {
        setError(r.error === "invalid" ? "이름은 1~60자, 소개는 300자까지 쓸 수 있어요." : "저장하지 못했어요.")
        return
      }
      setEditing(false)
      router.refresh()
    })
  }

  function remove() {
    if (!window.confirm(`「${title}」 플레이리스트를 지울까요? 담긴 곡은 지워지지 않아요.`)) return
    startTransition(async () => {
      const r = await deletePlaylist(id)
      if (!r.ok) return setError("지우지 못했어요.")
      router.push("/library?tab=playlists")
      router.refresh()
    })
  }

  if (!editing) {
    return (
      <>
        <button type="button" onClick={() => setEditing(true)} className={ghostButton}>
          <Pencil className="size-4" />
          수정
        </button>
        <button type="button" onClick={remove} disabled={pending} className={ghostButton}>
          <Trash2 className="size-4" />
          삭제
        </button>
        {error && <p className="w-full text-sm text-destructive">{error}</p>}
      </>
    )
  }

  return (
    <form onSubmit={save} className="flex w-full flex-col gap-3 rounded-2xl border bg-card p-4">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        이름
        <input
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          maxLength={PLAYLIST_TITLE_MAX}
          required
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        소개 <span className="font-normal text-muted-foreground">(선택)</span>
        <textarea
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          maxLength={PLAYLIST_DESCRIPTION_MAX}
          rows={3}
          placeholder="어떤 곡들을 모았는지 적어 보세요"
          className={inputClass}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.isPublic}
          onChange={(e) => setForm({ ...form, isPublic: e.target.checked })}
          className="size-4 accent-[var(--primary)]"
        />
        공개 <span className="text-muted-foreground">— 끄면 나만 볼 수 있어요</span>
      </label>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setEditing(false)
            setForm({ title, description: description ?? "", isPublic })
            setError(null)
          }}
          className={ghostButton}
        >
          취소
        </button>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          저장
        </button>
      </div>
    </form>
  )
}

/** 플레이리스트에서 곡 빼기 (만든 사람에게만 보여요) */
export function RemoveFromPlaylist({ playlistId, trackId, title }: { playlistId: string; trackId: string; title: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const r = await setPlaylistTrack(playlistId, trackId, false)
          if (r.ok) router.refresh()
        })
      }
      aria-label={`「${title}」 빼기`}
      title="플레이리스트에서 빼기"
      className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
    >
      <X className="size-4" />
    </button>
  )
}
