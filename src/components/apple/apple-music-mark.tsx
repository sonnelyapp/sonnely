import { Music2 } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Apple Music 연결 표시에 쓰는 음표.
 * Apple 로고·Apple Music 배지는 Apple 가이드라인에 맞는 공식 파일을 받아 써야 해서,
 * 그 전까지는 일반 음표 아이콘을 써요.
 */
export function AppleMusicMark({ className }: { className?: string }) {
  return <Music2 className={cn("size-4", className)} aria-hidden />
}
