import type { Track } from "@/lib/types"
import { STOREFRONT } from "./storefront"

/**
 * 공유할 Apple Music 주소. API가 준 url이 있으면 그걸 쓰고(곡은 앨범 주소에 ?i=곡ID가 붙어요),
 * 없으면 카탈로그 아이디로 만들어요. 보관함에만 있는 곡·내 플레이리스트는 공유할 주소가 없어요.
 */
function trustedAppleMusicUrl(url: string | undefined): string | undefined {
  if (!url) return undefined
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" && parsed.hostname === "music.apple.com" ? parsed.toString() : undefined
  } catch {
    return undefined
  }
}

export function trackAppleMusicUrl(
  track: Pick<Track, "id" | "libraryId" | "playParams" | "appleMusicUrl">
): string | undefined {
  const fromApi = trustedAppleMusicUrl(track.appleMusicUrl)
  if (fromApi) return fromApi
  const catalogId = track.playParams?.catalogId ?? (track.libraryId ? undefined : track.id)
  return catalogId && /^\d+$/.test(catalogId)
    ? `https://music.apple.com/${STOREFRONT}/song/${catalogId}`
    : undefined
}

export function collectionAppleMusicUrl(
  kind: "albums" | "playlists",
  catalogId: string | undefined,
  url?: string
): string | undefined {
  const fromApi = trustedAppleMusicUrl(url)
  if (fromApi) return fromApi
  if (!catalogId) return undefined
  if (kind === "albums") {
    return /^\d+$/.test(catalogId) ? `https://music.apple.com/${STOREFRONT}/album/${catalogId}` : undefined
  }
  return /^pl\.[\w-]+$/.test(catalogId)
    ? `https://music.apple.com/${STOREFRONT}/playlist/${catalogId}`
    : undefined
}

/** 클립보드에 복사해요. Clipboard API가 없는 웹뷰에서는 숨은 textarea로 대신해요. */
export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const textarea = document.createElement("textarea")
  textarea.value = text
  textarea.style.position = "fixed"
  textarea.style.opacity = "0"
  document.body.appendChild(textarea)
  textarea.select()
  try {
    if (!document.execCommand("copy")) throw new Error("copy failed")
  } finally {
    textarea.remove()
  }
}
