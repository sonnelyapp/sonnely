import { cn } from "@/lib/utils"

/**
 * Sonnely 마크: 높이가 다른 막대 다섯 개 (이퀄라이저, 48x48 기준 좌표).
 * 탭 아이콘(app/icon.svg)·앱 아이콘·공유 이미지도 같은 모양을 써요.
 */
export const LOGO_BARS = "M10 19v10M17 13v22M24 8v32M31 15v18M38 18v12"
export const LOGO_STROKE = 4.5

/** 마크만. 글자색 한 가지(흑백)로 그려요 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-8", className)} aria-hidden>
      <path
        d={LOGO_BARS}
        fill="none"
        stroke="currentColor"
        strokeWidth={LOGO_STROKE}
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Sonnely 로고 (마크 + 글자). 로고를 바꿀 때는 이 파일만 고치면 헤더 등에 같이 반영돼요 */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-1.5", className)}>
      <LogoMark />
      <span className="text-[22px] font-extrabold tracking-tight">Sonnely</span>
    </span>
  )
}
