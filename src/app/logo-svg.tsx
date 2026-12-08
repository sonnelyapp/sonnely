import { LOGO_BARS, LOGO_STROKE } from "@/components/logo"

/** 이미지(앱 아이콘·공유 이미지)용 Sonnely 마크. 어두운 바탕 위에 흰 막대 */
export function LogoSvg({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <path
        d={LOGO_BARS}
        fill="none"
        stroke="#ffffff"
        strokeWidth={LOGO_STROKE}
        strokeLinecap="round"
      />
    </svg>
  )
}
