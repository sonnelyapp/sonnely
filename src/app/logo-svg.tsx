import { LOGO_ARROW, LOGO_PLAY, LOGO_RING } from "@/components/logo"

/** 이미지(앱 아이콘·공유 이미지)용 Sonnely 마크. 어두운 바탕 위에 흰 고리 + 바이올렛 재생 버튼 */
export function LogoSvg({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <path d={LOGO_RING} fill="none" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
      <path d={LOGO_ARROW} fill="none" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
      <path d={LOGO_PLAY} fill="#af87ff" stroke="#af87ff" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  )
}
