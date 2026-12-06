import { Repeat2 } from "lucide-react"

import { cn } from "@/lib/utils"

/** Loop 로고 (마크 + 글자). 로고를 바꿀 때는 여기만 고치면 헤더 등에 같이 반영돼요 */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Repeat2 className="size-4" strokeWidth={2.5} aria-hidden />
      </span>
      <span className="text-xl font-extrabold tracking-tight">loop</span>
    </span>
  )
}
