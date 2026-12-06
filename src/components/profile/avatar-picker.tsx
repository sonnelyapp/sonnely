"use client"

import { useEffect, useId, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Camera, Loader2 } from "lucide-react"

import { FormMessage } from "@/components/auth/auth-shell"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { AVATAR_PX, AVATAR_SOURCE_MAX_BYTES } from "@/lib/media"
import { prepareAvatarUpload, setAvatar } from "@/lib/profile/avatar-actions"
import { putFile } from "@/lib/upload/put-file"
import { toSquareJpeg } from "@/lib/upload/square-image"

/** 프로필 사진 바꾸기·지우기. 고르면 바로 저장돼요 */
export function AvatarPicker({ avatarUrl, name }: { avatarUrl: string | null; name: string }) {
  const router = useRouter()
  const inputId = useId()
  const [url, setUrl] = useState(avatarUrl)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  // 화면을 떠날 때 미리보기 주소 정리
  const previewRef = useRef<string | null>(null)
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    },
    []
  )

  function showPreview(blob: Blob | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = blob ? URL.createObjectURL(blob) : null
    setPreview(previewRef.current)
  }

  function save(work: () => Promise<string | null>) {
    setError(null)
    startTransition(async () => {
      try {
        const next = await work()
        setUrl(next)
        showPreview(null)
        // 헤더의 작은 프로필 사진도 바뀌도록 새로 불러와요
        router.refresh()
      } catch (err) {
        showPreview(null)
        setError(err instanceof Error ? err.message : "사진을 바꾸지 못했어요.")
      }
    })
  }

  function pick(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith("image/")) return setError("사진 파일만 올릴 수 있어요.")
    if (file.size > AVATAR_SOURCE_MAX_BYTES) return setError("사진은 15MB까지 올릴 수 있어요.")

    save(async () => {
      let blob: Blob
      try {
        blob = await toSquareJpeg(file, AVATAR_PX)
      } catch {
        throw new Error("이 사진은 열 수 없어요. JPG나 PNG로 해 주세요.")
      }
      showPreview(blob)
      const prepared = await prepareAvatarUpload(blob.size)
      if (!prepared.ok) throw new Error(prepared.error)
      try {
        await putFile(prepared.uploadUrl, blob, "image/jpeg")
      } catch {
        throw new Error("사진을 올리지 못했어요. 인터넷 연결을 확인해 주세요.")
      }
      const result = await setAvatar(prepared.key)
      if (!result.ok) throw new Error(result.error)
      return result.avatarUrl
    })
  }

  function remove() {
    save(async () => {
      const result = await setAvatar(null)
      if (!result.ok) throw new Error(result.error)
      return null
    })
  }

  const shown = preview ?? url

  return (
    <section className="flex flex-col items-center gap-4">
      <label htmlFor={inputId} className="group relative cursor-pointer" aria-label="프로필 사진 바꾸기">
        <Avatar className="size-28">
          {shown && <AvatarImage src={shown} alt="" referrerPolicy="no-referrer" />}
          <AvatarFallback className="text-4xl font-bold">{name.slice(0, 1)}</AvatarFallback>
        </Avatar>
        <span
          data-pending={pending}
          className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100 data-[pending=true]:opacity-100"
        >
          {pending ? <Loader2 className="size-6 animate-spin" /> : <Camera className="size-6" />}
        </span>
      </label>
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={pending}
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = "" // 같은 사진을 다시 골라도 동작하게
        }}
      />
      <div className="flex gap-2">
        <label
          htmlFor={inputId}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-medium hover:bg-muted aria-disabled:pointer-events-none aria-disabled:opacity-50"
          aria-disabled={pending}
        >
          <Camera className="size-4" />
          사진 바꾸기
        </label>
        {shown && (
          <Button type="button" variant="ghost" size="sm" onClick={remove} disabled={pending}>
            지우기
          </Button>
        )}
      </div>
      <FormMessage error={error ?? undefined} />
    </section>
  )
}
