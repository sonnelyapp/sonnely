/** R2에 저장된 파일 경로(key)를 재생·표시용 공개 주소로 바꿔요 */
const publicBase = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "").replace(/\/+$/, "")

export function publicMediaUrl(key: string | null | undefined): string | undefined {
  if (!key || !publicBase) return undefined
  return `${publicBase}/${key}`
}

/** 공개 주소에서 R2 경로(key)를 거꾸로 뽑아요. 우리 저장소 주소가 아니면 null (예: 구글 프로필 사진) */
export function mediaKeyFromUrl(url: string | null | undefined): string | null {
  if (!url || !publicBase || !url.startsWith(`${publicBase}/`)) return null
  return url.slice(publicBase.length + 1)
}

/** 프로필 사진: 브라우저에서 정사각형으로 줄인 뒤 JPG로 올려요 */
export const AVATAR_PX = 400
export const AVATAR_MAX_BYTES = 1024 * 1024
/** 줄이기 전 원본 사진은 이만큼까지 받아요 (휴대폰 사진) */
export const AVATAR_SOURCE_MAX_BYTES = 15 * 1024 * 1024

export const AUDIO_MAX_BYTES = 20 * 1024 * 1024
export const COVER_MAX_BYTES = 2 * 1024 * 1024
export const AUDIO_TYPES = ["audio/mpeg"] as const
export const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"] as const

export type AudioType = (typeof AUDIO_TYPES)[number]
export type CoverType = (typeof COVER_TYPES)[number]

export const COVER_EXTENSIONS: Record<CoverType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
}
