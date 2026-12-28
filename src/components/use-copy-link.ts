import { usePlayer } from "@/components/player/player-context"
import { copyText } from "@/lib/apple/share-link"
import { useT } from "@/lib/i18n/locale"

export function useCopyLink(shareUrl: string | undefined) {
  const { notify } = usePlayer()
  const t = useT().track
  if (!shareUrl) return undefined

  return () => {
    copyText(shareUrl).then(
      () => notify(t.linkCopied),
      (error) => {
        console.error(error)
        notify(t.linkCopyFailed)
      }
    )
  }
}
