/** R2에 저장된 파일 경로(key)를 재생·표시용 공개 주소로 바꿔요 */
const publicBase = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "").replace(/\/+$/, "")

export function publicMediaUrl(key: string | null | undefined): string | undefined {
  if (!key || !publicBase) return undefined
  return `${publicBase}/${key}`
}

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
