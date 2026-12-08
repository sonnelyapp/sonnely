import { cn } from "@/lib/utils"

/**
 * Sonnely 마크: 재생 버튼을 감싸는 반복 화살표 (48x48 기준 좌표).
 * 탭 아이콘(app/icon.svg)·앱 아이콘·공유 이미지도 같은 모양을 써요.
 */
export const LOGO_RING = "M31.51 9.87 A16 16 0 1 1 16.49 9.87"
export const LOGO_ARROW = "M16.49 9.87 l-1.2 -6.2 M16.49 9.87 l5.8 -2.4"
export const LOGO_PLAY = "M20.5 17.5 L31 24 L20.5 30.5 Z"

/** 마크만. 고리는 글자색, 재생 버튼은 Sonnely 바이올렛이에요 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-8", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round">
        <path d={LOGO_RING} />
        <path d={LOGO_ARROW} />
      </g>
      <path
        d={LOGO_PLAY}
        className="fill-brand stroke-brand"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Sonnely 로고 (마크 + 글자). 로고를 바꿀 때는 이 파일만 고치면 헤더 등에 같이 반영돼요 */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-1.5", className)}>
      <LogoMark />
      <span className="text-[22px] font-extrabold tracking-tight">sonnely</span>
    </span>
  )
}
