"use client"

import { notFound, useSearchParams } from "next/navigation"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { ConnectPrompt } from "@/components/apple/connect-prompt"
import { fetchAllPages, useAppleLoader, withAppleRetry } from "@/components/apple/use-apple-api"
import { AlbumView } from "@/components/collection/album-view"
import { CollectionSkeleton } from "@/components/collection/collection-header"
import { PlaylistView } from "@/components/collection/playlist-view"
import { buttonVariants } from "@/components/ui/button"
import type { AmAlbum, AmList, AmPlaylist, AmSong } from "@/lib/apple/types"

/** 내 플레이리스트는 길 수 있어서 1,000곡까지 불러와요 */
const MAX_PLAYLIST_TRACKS = 1000

function LoadError({ retry }: { retry: () => void }) {
  const { reconnect } = useAppleMusic()
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center text-sm text-muted-foreground">
      <p>보관함을 불러오지 못했어요. 연결이 깨졌거나 Apple Music이 잠시 응답하지 않을 수 있어요.</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={retry} className={buttonVariants({ size: "sm", className: "rounded-full" })}>
          다시 시도
        </button>
        <button
          type="button"
          onClick={() => void reconnect()}
          className={buttonVariants({ size: "sm", variant: "outline", className: "rounded-full" })}
        >
          다시 연결
        </button>
      </div>
    </div>
  )
}

function AuthExpired() {
  return (
    <ConnectPrompt
      title="Apple Music 연결이 끊겼어요"
      description="다시 연결하면 보관함을 불러올 수 있어요."
    />
  )
}

/** 보관함 앨범 (l.xxx) */
export function LibraryAlbum({ id }: { id: string }) {
  const song = useSearchParams().get("song") ?? undefined
  const state = useAppleLoader(`album:${id}`, async (music) => {
    const { data } = await withAppleRetry(() =>
      music.api.music<AmList<AmAlbum>>(`/v1/me/library/albums/${id}`, {
        include: "tracks",
      })
    )
    return data.data[0] ?? null
  })

  if (state.status === "loading") return <CollectionSkeleton />
  if (state.status === "signed-out") return <ConnectPrompt />
  if (state.status === "auth-expired") return <AuthExpired />
  if (state.status === "error") return <LoadError retry={state.retry} />
  if (!state.data) notFound()
  return <AlbumView album={state.data} highlight={song} />
}

/** 내 플레이리스트 (p.xxx) */
export function LibraryPlaylist({ id }: { id: string }) {
  const state = useAppleLoader(`playlist:${id}`, async (music) => {
    const [{ data }, tracks] = await Promise.all([
      withAppleRetry(() => music.api.music<AmList<AmPlaylist>>(`/v1/me/library/playlists/${id}`)),
      fetchAllPages<AmSong>(
        music,
        `/v1/me/library/playlists/${id}/tracks`,
        { limit: 100, include: "catalog" },
        MAX_PLAYLIST_TRACKS
      ).catch(() => [] as AmSong[]),
    ])
    const playlist = data.data[0]
    if (!playlist) return null
    return { ...playlist, relationships: { tracks: { data: tracks } } } satisfies AmPlaylist
  })

  if (state.status === "loading") return <CollectionSkeleton />
  if (state.status === "signed-out") return <ConnectPrompt />
  if (state.status === "auth-expired") return <AuthExpired />
  if (state.status === "error") return <LoadError retry={state.retry} />
  if (!state.data) notFound()
  return <PlaylistView playlist={state.data} curator="내 플레이리스트" />
}
