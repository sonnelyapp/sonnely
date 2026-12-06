"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { type ModerationAction, moderateTrack } from "@/lib/admin/actions"

const LABELS: Record<ModerationAction, string> = {
  hide: "숨기기",
  dismiss: "문제 없음",
  restore: "다시 공개",
}

const CONFIRM: Partial<Record<ModerationAction, string>> = {
  hide: "이 곡을 숨길까요? 올린 사람만 볼 수 있고 차트에서 빠져요.",
  restore: "이 곡을 다시 공개할까요?",
}

/** 신고된 곡 처리 버튼. 처리하면 목록을 새로 불러와요 */
export function ModerationButtons({
  trackId,
  actions,
}: {
  trackId: string
  actions: ModerationAction[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [running, setRunning] = useState<ModerationAction | null>(null)
  const [error, setError] = useState<string | null>(null)

  function run(action: ModerationAction) {
    const question = CONFIRM[action]
    if (question && !window.confirm(question)) return
    setError(null)
    setRunning(action)
    startTransition(async () => {
      const result = await moderateTrack(trackId, action)
      if (result.ok) router.refresh()
      else setError(result.error)
      setRunning(null)
    })
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        {actions.map((action) => (
          <Button
            key={action}
            size="sm"
            variant={action === "hide" ? "destructive" : "outline"}
            disabled={pending}
            onClick={() => run(action)}
          >
            {running === action && <Loader2 className="animate-spin" />}
            {LABELS[action]}
          </Button>
        ))}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
