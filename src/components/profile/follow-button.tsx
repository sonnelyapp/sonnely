"use client"

import { useOptimistic, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { UserCheck, UserPlus } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { setFollow } from "@/lib/follows/actions"
import { cn } from "@/lib/utils"

/** 팔로우 버튼. 누르면 바로 바뀌고, 저장에 실패하면 원래대로 돌아가요 */
export function FollowButton({
  artistId,
  handle,
  following,
  loggedIn,
}: {
  artistId: string
  handle: string
  following: boolean
  loggedIn: boolean
}) {
  const router = useRouter()
  // 서버에 저장된 마지막 상태. 저장에 실패하면 화면이 이 값으로 돌아와요
  const [saved, setSaved] = useState(following)
  const [shown, setOptimistic] = useOptimistic(saved)
  const [pending, startTransition] = useTransition()

  const className = cn(
    buttonVariants({ variant: shown ? "outline" : "default" }),
    "shrink-0 rounded-full px-5"
  )

  if (!loggedIn) {
    return (
      <Link href={`/login?next=/artist/${handle}`} className={className}>
        <UserPlus />
        팔로우
      </Link>
    )
  }

  function toggle() {
    const next = !shown
    startTransition(async () => {
      setOptimistic(next)
      const result = await setFollow(artistId, next)
      if (result.ok) {
        setSaved(next)
        // 팔로워 수를 새로 불러와요
        router.refresh()
      }
    })
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={shown}
      className={className}
    >
      {shown ? <UserCheck /> : <UserPlus />}
      {shown ? "팔로잉" : "팔로우"}
    </button>
  )
}
