"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { Flag, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { reportTrack } from "@/lib/reports/actions"
import { cn } from "@/lib/utils"

const REASONS = [
  { id: "copyright", label: "남의 곡이에요 (저작권)" },
  { id: "spam", label: "스팸·광고예요" },
  { id: "offensive", label: "불쾌하거나 해로운 내용이에요" },
  { id: "other", label: "기타" },
] as const

/** 곡 신고. 누르면 아래로 이유를 고르는 칸이 펼쳐져요 */
export function ReportButton({ trackId, loggedIn }: { trackId: string; loggedIn: boolean }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<string | null>(null)
  const [detail, setDetail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [pending, startTransition] = useTransition()

  const trigger = (
    <span className="inline-flex items-center gap-1.5">
      <Flag className="size-3.5" aria-hidden />
      신고
    </span>
  )
  const triggerClass = "text-xs text-muted-foreground hover:text-foreground"

  if (!loggedIn) {
    return (
      <Link href={`/login?next=/track/${trackId}`} className={triggerClass}>
        {trigger}
      </Link>
    )
  }

  if (done) {
    return <p className="text-xs text-muted-foreground">신고가 접수됐어요. 확인 후 조치할게요.</p>
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!reason) return setError("신고 이유를 골라주세요.")
    setError(null)
    startTransition(async () => {
      const result = await reportTrack(trackId, reason, detail)
      if (result.ok) setDone(true)
      else setError(result.error)
    })
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={triggerClass}
      >
        {trigger}
      </button>
      {open && (
        <form
          onSubmit={submit}
          className="flex w-full max-w-md flex-col gap-3 rounded-xl border bg-muted/30 p-4"
        >
          <fieldset className="flex flex-col gap-2" disabled={pending}>
            <legend className="mb-2 text-sm font-semibold">어떤 문제가 있나요?</legend>
            {REASONS.map((r) => (
              <label
                key={r.id}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm",
                  reason === r.id && "border-primary"
                )}
              >
                <input
                  type="radio"
                  name="reason"
                  value={r.id}
                  checked={reason === r.id}
                  onChange={() => setReason(r.id)}
                  className="accent-[var(--primary)]"
                />
                {r.label}
              </label>
            ))}
          </fieldset>
          <textarea
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            maxLength={500}
            rows={2}
            disabled={pending}
            placeholder="자세한 설명 (선택). 저작권이면 원곡 정보를 적어주세요."
            aria-label="신고 설명"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
          {error && (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              취소
            </Button>
            <Button type="submit" variant="destructive" size="sm" disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              신고하기
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
