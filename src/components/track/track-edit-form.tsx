"use client"

import { useEffect, useId, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ImagePlus, Loader2, Trash2 } from "lucide-react"

import { FormMessage } from "@/components/auth/auth-shell"
import { CoverArt } from "@/components/cover-art"
import { GenrePicker } from "@/components/track/genre-picker"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { GenreId } from "@/lib/genres"
import { COVER_MAX_BYTES, COVER_TYPES, type CoverType } from "@/lib/media"
import {
  type CoverChange,
  deleteTrack,
  prepareCoverChange,
  updateTrack,
} from "@/lib/track-manage/actions"
import { putFile } from "@/lib/upload/put-file"

type EditableTrack = {
  id: string
  title: string
  description: string
  genre: GenreId
  coverUrl?: string
  coverHue: number
}

/** 곡 정보 수정과 삭제. 음원 파일은 바꿀 수 없어요 (루프 수가 다른 곡에 붙는 걸 막기 위해) */
export function TrackEditForm({
  track,
  extra,
}: {
  track: EditableTrack
  /** 저장 버튼과 삭제 사이에 넣을 다른 편집 칸 (가사 등) */
  extra?: React.ReactNode
}) {
  const router = useRouter()
  const ids = useId()

  const [title, setTitle] = useState(track.title)
  const [genre, setGenre] = useState<GenreId>(track.genre)
  const [description, setDescription] = useState(track.description)
  const [newCover, setNewCover] = useState<File | null>(null)
  const [removeCover, setRemoveCover] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, startSaving] = useTransition()
  const [deleting, startDeleting] = useTransition()
  const busy = saving || deleting

  // 화면을 떠날 때 미리보기 주소 정리
  const previewRef = useRef<string | null>(null)
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    },
    []
  )

  function pickCover(file: File | undefined) {
    setError(null)
    if (!file) return
    if (!COVER_TYPES.includes(file.type as CoverType)) {
      return setError("커버는 JPG, PNG, WEBP 이미지만 올릴 수 있어요.")
    }
    if (file.size > COVER_MAX_BYTES) return setError("커버 이미지는 2MB까지 올릴 수 있어요.")
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = URL.createObjectURL(file)
    setPreview(previewRef.current)
    setNewCover(file)
    setRemoveCover(false)
  }

  function clearCover() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = null
    setPreview(null)
    setNewCover(null)
    setRemoveCover(true)
  }

  const shownCover = preview ?? (removeCover ? undefined : track.coverUrl)

  function save(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startSaving(async () => {
      let cover: CoverChange = removeCover ? { kind: "remove" } : { kind: "keep" }
      if (newCover) {
        const prepared = await prepareCoverChange(track.id, newCover.type, newCover.size)
        if (!prepared.ok) return setError(prepared.error)
        try {
          await putFile(prepared.uploadUrl, newCover, newCover.type)
        } catch {
          return setError("커버를 올리지 못했어요. 인터넷 연결을 확인해 주세요.")
        }
        cover = { kind: "replace", key: prepared.coverKey }
      }
      const result = await updateTrack({ trackId: track.id, title, description, genre, cover })
      if (!result.ok) return setError(result.error)
      router.push(`/track/${track.id}`)
      router.refresh()
    })
  }

  function remove() {
    const ok = window.confirm(
      `"${track.title}"을(를) 지울까요?\n루프 수, 좋아요, 댓글도 모두 사라지고 되돌릴 수 없어요.`
    )
    if (!ok) return
    setError(null)
    startDeleting(async () => {
      // 성공하면 서버가 내 프로필로 보내줘요. 여기로 돌아오면 실패한 거예요
      const result = await deleteTrack(track.id)
      setError(result.error)
    })
  }

  return (
    <div className="flex flex-col gap-10">
      <form onSubmit={save} className="flex flex-col gap-8">
        <FormMessage error={error ?? undefined} />

        <div className="grid gap-8 sm:grid-cols-[180px_1fr]">
          <section className="flex flex-col gap-3">
            <Label className="text-base">커버</Label>
            <CoverArt hue={track.coverHue} src={shownCover} className="w-40 rounded-xl sm:w-[180px]" />
            <div className="flex w-40 gap-2 sm:w-[180px]">
              <label
                htmlFor={`${ids}-cover`}
                className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-xs font-medium hover:bg-muted"
              >
                <ImagePlus className="size-3.5" />
                바꾸기
              </label>
              <input
                id={`${ids}-cover`}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={busy}
                onChange={(e) => pickCover(e.target.files?.[0])}
              />
              {shownCover && (
                <Button type="button" variant="outline" size="sm" onClick={clearCover} disabled={busy}>
                  지우기
                </Button>
              )}
            </div>
          </section>

          <section className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${ids}-title`}>곡 제목</Label>
              <Input
                id={`${ids}-title`}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
                disabled={busy}
                className="h-11 px-3"
                required
              />
            </div>
            <GenrePicker value={genre} onChange={setGenre} disabled={busy} />
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${ids}-desc`}>소개</Label>
              <textarea
                id={`${ids}-desc`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
                rows={5}
                disabled={busy}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
              />
            </div>
          </section>
        </div>

        <div className="flex gap-2">
          <Button type="submit" size="lg" className="h-11 flex-1 text-[15px]" disabled={busy}>
            {saving && <Loader2 className="animate-spin" />}
            저장하기
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-11"
            disabled={busy}
            onClick={() => router.back()}
          >
            취소
          </Button>
        </div>
      </form>

      {extra}

      <section className="flex flex-col gap-3 rounded-xl border border-destructive/40 p-5">
        <h2 className="font-bold">곡 삭제</h2>
        <p className="text-sm text-muted-foreground">
          음원과 커버 파일, 루프 수, 좋아요, 댓글이 모두 지워지고 되돌릴 수 없어요.
        </p>
        <Button
          type="button"
          variant="destructive"
          className="w-fit"
          disabled={busy}
          onClick={remove}
        >
          {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}이 곡 지우기
        </Button>
      </section>
    </div>
  )
}
