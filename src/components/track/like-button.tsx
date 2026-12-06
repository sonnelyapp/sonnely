"use client"

import { useOptimistic, useState, useTransition } from "react"
import Link from "next/link"
import { Heart } from "lucide-react"

import { setLike } from "@/lib/likes/actions"
import { formatCount } from "@/lib/format"
import { cn } from "@/lib/utils"

type LikeState = { liked: boolean; count: number }

/** 좋아요 버튼. 누르면 바로 바뀌고, 저장에 실패하면 원래대로 돌아가요 */
export function LikeButton({
  trackId,
  liked,
  count,
  loggedIn,
}: {
  trackId: string
  liked: boolean
  count: number
  loggedIn: boolean
}) {
  // 서버에 저장된 마지막 상태. 저장에 실패하면 화면이 이 값으로 돌아와요
  const [saved, setSaved] = useState<LikeState>({ liked, count })
  const [state, setOptimistic] = useOptimistic(saved)
  const [pending, startTransition] = useTransition()

  const className = cn(
    "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold tabular-nums transition-colors",
    state.liked
      ? "border-primary/50 bg-primary/10 text-primary"
      : "text-muted-foreground hover:border-foreground/30 hover:text-foreground"
  )
  const content = (
    <>
      <Heart className={cn("size-4", state.liked && "fill-current")} aria-hidden />
      좋아요 {formatCount(state.count)}
    </>
  )

  if (!loggedIn) {
    return (
      <Link href={`/login?next=/track/${trackId}`} className={className} title="로그인하고 좋아요 누르기">
        {content}
      </Link>
    )
  }

  function toggle() {
    const next: LikeState = {
      liked: !state.liked,
      count: Math.max(0, state.count + (state.liked ? -1 : 1)),
    }
    startTransition(async () => {
      setOptimistic(next)
      const result = await setLike(trackId, next.liked)
      if (result.ok) setSaved(next)
    })
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={state.liked}
      className={className}
    >
      {content}
    </button>
  )
}

