"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { Check, ListPlus, Lock, Plus } from "lucide-react"

import { PLAYLIST_TITLE_MAX } from "@/lib/playlist-limits"
import {
  type PlaylistChoice,
  createPlaylist,
  getPlaylistChoices,
  setPlaylistTrack,
} from "@/lib/playlists/actions"
import { cn } from "@/lib/utils"

const ERRORS = {
  login: "로그인이 필요해요.",
  invalid: "이름을 1~60자로 적어 주세요.",
  limit: "더 담을 수 없어요. (플레이리스트 100개, 곡 300개까지)",
  failed: "저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
} as const

/** 곡 페이지의 "담기" 버튼: 내 플레이리스트에 이 곡을 넣고 빼거나, 새로 만들어 담아요 */
export function AddToPlaylist({ trackId, loggedIn }: { trackId: string; loggedIn: boolean }) {
  const [open, setOpen] = useState(false)
  const [choices, setChoices] = useState<PlaylistChoice[] | null>(null)
  const [title, setTitle] = useState("")
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const boxRef = useRef<HTMLDivElement>(null)

  // 바깥을 누르거나 Esc를 누르면 닫아요
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  const buttonClass =
    "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"

  if (!loggedIn) {
    return (
      <Link href={`/login?next=/track/${trackId}`} className={buttonClass} title="로그인하고 플레이리스트에 담기">
        <ListPlus className="size-4" aria-hidden />
        담기
      </Link>
    )
  }

  function toggleOpen() {
    const next = !open
    setOpen(next)
    setMessage(null)
    if (next) {
      // 열 때마다 최신 목록을 불러와요
      startTransition(async () => {
        const r = await getPlaylistChoices(trackId)
        if (r.ok) setChoices(r.playlists)
        else setMessage(ERRORS[r.error])
      })
    }
  }

  function toggleTrack(choice: PlaylistChoice) {
    const add = !choice.hasTrack
    setChoices((cs) => cs?.map((c) => (c.id === choice.id ? { ...c, hasTrack: add } : c)) ?? null)
    setMessage(null)
    startTransition(async () => {
      const r = await setPlaylistTrack(choice.id, trackId, add)
      if (!r.ok) {
        // 실패하면 원래대로 돌려요
        setChoices((cs) => cs?.map((c) => (c.id === choice.id ? { ...c, hasTrack: !add } : c)) ?? null)
        setMessage(ERRORS[r.error])
      }
    })
  }

  function create(e: React.FormEvent) {
    e.preventDefault()
    const name = title.trim()
    if (!name) return
    setMessage(null)
    startTransition(async () => {
      const r = await createPlaylist(name, trackId)
      if (!r.ok) return setMessage(ERRORS[r.error])
      setTitle("")
      setChoices((cs) => [{ id: r.id, title: name, isPublic: true, hasTrack: true }, ...(cs ?? [])])
      setMessage(`새 플레이리스트 「${name}」에 담았어요.`)
    })
  }

  const count = choices?.filter((c) => c.hasTrack).length ?? 0

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(buttonClass, count > 0 && "border-primary/50 bg-primary/10 text-primary")}
      >
        <ListPlus className="size-4" aria-hidden />
        담기
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="플레이리스트에 담기"
          className="absolute top-full left-0 z-30 mt-2 w-72 animate-in rounded-xl border bg-popover p-2 text-popover-foreground shadow-2xl duration-150 fade-in zoom-in-95"
        >
          <p className="px-2 pt-1 pb-2 text-xs font-semibold text-muted-foreground">
            플레이리스트에 담기
          </p>

          <ul className="flex max-h-60 flex-col overflow-y-auto">
            {choices === null && (
              <li className="px-2 py-3 text-sm text-muted-foreground">불러오는 중…</li>
            )}
            {choices?.length === 0 && (
              <li className="px-2 py-3 text-sm text-muted-foreground">
                아직 플레이리스트가 없어요. 아래에서 새로 만들어 보세요.
              </li>
            )}
            {choices?.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => toggleTrack(c)}
                  aria-pressed={c.hasTrack}
                  className="flex h-10 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm hover:bg-muted"
                >
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-md border",
                      c.hasTrack && "border-primary bg-primary text-primary-foreground"
                    )}
                  >
                    {c.hasTrack && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{c.title}</span>
                  {!c.isPublic && (
                    <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-label="비공개" />
                  )}
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={create} className="mt-2 flex gap-1.5 border-t pt-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={PLAYLIST_TITLE_MAX}
              placeholder="새 플레이리스트 이름"
              aria-label="새 플레이리스트 이름"
              className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <button
              type="submit"
              disabled={pending || !title.trim()}
              aria-label="만들고 담기"
              className="flex h-9 shrink-0 items-center gap-1 rounded-lg bg-primary px-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              <Plus className="size-4" />
              만들기
            </button>
          </form>

          {message && <p className="px-2 pt-2 text-xs text-muted-foreground">{message}</p>}
        </div>
      )}
    </div>
  )
}
