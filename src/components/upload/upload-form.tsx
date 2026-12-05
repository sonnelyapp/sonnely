"use client"

import { useEffect, useId, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { FileAudio, ImagePlus, Loader2, X } from "lucide-react"

import { FormMessage } from "@/components/auth/auth-shell"
import { Waveform } from "@/components/track/waveform"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { type AudioAnalysis, analyzeAudio, normalizeAudioType } from "@/lib/audio-analysis"
import { formatDuration } from "@/lib/format"
import { GENRES, type GenreId } from "@/lib/genres"
import { AUDIO_MAX_BYTES, COVER_MAX_BYTES, COVER_TYPES, type CoverType } from "@/lib/media"
import { prepareUpload, publishTrack } from "@/lib/upload/actions"
import { cn } from "@/lib/utils"

type Status =
  | { step: "idle" }
  | { step: "analyzing" }
  | { step: "uploading"; progress: number }
  | { step: "publishing" }

function formatMB(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`
}

function titleFromFileName(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim().slice(0, 80)
}

/** 업로드 진행률을 보려고 fetch 대신 XMLHttpRequest를 써요 */
function putFile(
  url: string,
  file: File,
  contentType: string,
  onProgress: (ratio: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", url)
    xhr.setRequestHeader("Content-Type", contentType)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total)
    }
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`))
    xhr.onerror = () => reject(new Error("network"))
    xhr.send(file)
  })
}

export function UploadForm() {
  const router = useRouter()
  const ids = useId()

  const [audio, setAudio] = useState<File | null>(null)
  const [analysis, setAnalysis] = useState<AudioAnalysis | null>(null)
  const [cover, setCover] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [title, setTitle] = useState("")
  const [genre, setGenre] = useState<GenreId | null>(null)
  const [description, setDescription] = useState("")
  const [original, setOriginal] = useState(false)
  const [status, setStatus] = useState<Status>({ step: "idle" })
  const [error, setError] = useState<string | null>(null)

  const busy = status.step !== "idle"

  // 화면을 떠날 때 커버 미리보기 주소 정리
  const previewRef = useRef<string | null>(null)
  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
  }, [])

  function setPreview(file: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = file ? URL.createObjectURL(file) : null
    setCoverPreview(previewRef.current)
  }

  async function onAudioChange(file: File | undefined) {
    setError(null)
    if (!file) return
    if (!normalizeAudioType(file)) return setError("MP3 파일만 올릴 수 있어요.")
    if (file.size > AUDIO_MAX_BYTES) return setError("음원 파일은 20MB까지 올릴 수 있어요.")

    setAudio(file)
    setAnalysis(null)
    if (!title) setTitle(titleFromFileName(file.name))
    setStatus({ step: "analyzing" })
    try {
      const result = await analyzeAudio(file)
      if (result.durationSec > 1200) {
        setAudio(null)
        setError("곡 길이는 20분 이하여야 해요.")
      } else {
        setAnalysis(result)
      }
    } catch {
      setAudio(null)
      setError("이 파일은 읽을 수 없어요. 다른 MP3 파일로 시도해 주세요.")
    } finally {
      setStatus({ step: "idle" })
    }
  }

  function onCoverChange(file: File | undefined) {
    setError(null)
    if (!file) return
    if (!COVER_TYPES.includes(file.type as CoverType)) {
      return setError("커버는 JPG, PNG, WEBP 이미지만 올릴 수 있어요.")
    }
    if (file.size > COVER_MAX_BYTES) return setError("커버 이미지는 2MB까지 올릴 수 있어요.")
    setCover(file)
    setPreview(file)
  }

  function removeCover() {
    setCover(null)
    setPreview(null)
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!audio || !analysis) return setError("음원 파일을 골라주세요.")
    if (!title.trim()) return setError("곡 제목을 입력해 주세요.")
    if (!genre) return setError("장르를 골라주세요.")
    if (!original) return setError("직접 만든 곡인지 확인해 주세요.")

    try {
      setStatus({ step: "uploading", progress: 0 })
      const prepared = await prepareUpload({
        audioType: "audio/mpeg",
        audioSize: audio.size,
        coverType: cover?.type,
        coverSize: cover?.size,
      })
      if (!prepared.ok) throw new Error(prepared.error)

      // 커버는 작아서 진행률은 음원 기준으로만 보여줘요
      await putFile(prepared.audioUploadUrl, audio, "audio/mpeg", (p) =>
        setStatus({ step: "uploading", progress: p })
      )
      if (cover && prepared.coverUploadUrl) {
        await putFile(prepared.coverUploadUrl, cover, cover.type, () => {})
      }

      setStatus({ step: "publishing" })
      const published = await publishTrack({
        trackId: prepared.trackId,
        title,
        description,
        genre,
        durationSec: analysis.durationSec,
        waveform: analysis.waveform,
        coverType: cover?.type,
      })
      if (!published.ok) throw new Error(published.error)

      router.push(`/track/${published.trackId}`)
    } catch (err) {
      const message = err instanceof Error ? err.message : ""
      setError(
        message && !message.startsWith("HTTP") && message !== "network"
          ? message
          : "업로드 중 문제가 생겼어요. 인터넷 연결을 확인하고 다시 시도해 주세요."
      )
      setStatus({ step: "idle" })
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-8">
      <FormMessage error={error ?? undefined} />

      {/* 음원 */}
      <section className="flex flex-col gap-3">
        <Label htmlFor={`${ids}-audio`} className="text-base">
          음원 파일
        </Label>
        <label
          htmlFor={`${ids}-audio`}
          className={cn(
            "flex cursor-pointer flex-col gap-4 rounded-xl border border-dashed p-5 transition-colors hover:border-primary/60 hover:bg-muted/30",
            busy && "pointer-events-none opacity-60"
          )}
        >
          <input
            id={`${ids}-audio`}
            type="file"
            accept=".mp3,audio/mpeg"
            className="sr-only"
            disabled={busy}
            onChange={(e) => onAudioChange(e.target.files?.[0])}
          />
          {audio ? (
            <>
              <div className="flex items-center gap-3">
                <FileAudio className="size-8 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{audio.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatMB(audio.size)}
                    {analysis && ` · ${formatDuration(analysis.durationSec)}`}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">바꾸기</span>
              </div>
              {status.step === "analyzing" && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> 파형 만드는 중…
                </p>
              )}
              {analysis && <Waveform peaks={analysis.waveform} className="h-14" />}
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <FileAudio className="size-10 text-muted-foreground" />
              <p className="text-sm font-semibold">눌러서 MP3 파일 고르기</p>
              <p className="text-xs text-muted-foreground">최대 20MB, 20분 이하</p>
            </div>
          )}
        </label>
      </section>

      <div className="grid gap-8 sm:grid-cols-[180px_1fr]">
        {/* 커버 */}
        <section className="flex flex-col gap-3">
          <Label htmlFor={`${ids}-cover`} className="text-base">
            커버 <span className="text-xs font-normal text-muted-foreground">(선택)</span>
          </Label>
          <div className="relative">
            <label
              htmlFor={`${ids}-cover`}
              className={cn(
                "flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed text-center transition-colors hover:border-primary/60 hover:bg-muted/30 sm:w-[180px]",
                busy && "pointer-events-none opacity-60"
              )}
            >
              <input
                id={`${ids}-cover`}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={busy}
                onChange={(e) => onCoverChange(e.target.files?.[0])}
              />
              {coverPreview ? (
                // eslint-disable-next-line @next/next/no-img-element -- 브라우저 안의 임시 미리보기라 최적화가 필요 없어요
                <img src={coverPreview} alt="커버 미리보기" className="size-full object-cover" />
              ) : (
                <>
                  <ImagePlus className="size-8 text-muted-foreground" />
                  <span className="px-4 text-xs text-muted-foreground">
                    JPG·PNG·WEBP
                    <br />
                    최대 2MB
                  </span>
                </>
              )}
            </label>
            {coverPreview && !busy && (
              <button
                type="button"
                onClick={removeCover}
                aria-label="커버 지우기"
                className="absolute top-2 right-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80 sm:right-auto sm:left-[148px]"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </section>

        {/* 곡 정보 */}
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

          <fieldset className="flex flex-col gap-2" disabled={busy}>
            <legend className="mb-2 text-sm font-medium">장르</legend>
            <div className="flex flex-wrap gap-2">
              {GENRES.map((g) => (
                <label
                  key={g.id}
                  className={cn(
                    "inline-flex h-8 cursor-pointer items-center rounded-full border px-3.5 text-sm font-medium transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                    genre === g.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                  )}
                >
                  <input
                    type="radio"
                    name="genre"
                    value={g.id}
                    checked={genre === g.id}
                    onChange={() => setGenre(g.id)}
                    className="sr-only"
                  />
                  {g.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor={`${ids}-desc`}>
              소개 <span className="text-xs font-normal text-muted-foreground">(선택)</span>
            </Label>
            <textarea
              id={`${ids}-desc`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={4}
              disabled={busy}
              placeholder="곡에 담긴 이야기, 작업 과정, 함께한 사람들…"
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
            />
          </div>
        </section>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-muted/40 p-4 text-sm">
        <input
          type="checkbox"
          checked={original}
          onChange={(e) => setOriginal(e.target.checked)}
          disabled={busy}
          className="mt-0.5 size-4 accent-[var(--primary)]"
        />
        <span>
          <span className="font-semibold">직접 만든 곡이에요.</span>
          <span className="block text-muted-foreground">
            다른 사람의 곡, 허락받지 않은 커버나 샘플은 올릴 수 없어요. 신고되면 숨겨질 수 있어요.
          </span>
        </span>
      </label>

      <Button type="submit" size="lg" className="h-12 text-[15px]" disabled={busy || !analysis}>
        {status.step === "uploading" && (
          <>
            <Loader2 className="animate-spin" />
            올리는 중 {Math.round(status.progress * 100)}%
          </>
        )}
        {status.step === "publishing" && (
          <>
            <Loader2 className="animate-spin" />
            공개하는 중…
          </>
        )}
        {(status.step === "idle" || status.step === "analyzing") && "곡 올리기"}
      </Button>
    </form>
  )
}
