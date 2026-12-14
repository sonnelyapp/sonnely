"use client"

import { CollectionHeader } from "@/components/collection/collection-header"
import { PlaylistTracks } from "@/components/collection/playlist-tracks"
import { artworkUrl, hueFromId, plainText, songsToTracks } from "@/lib/apple/convert"
import type { AmPlaylist } from "@/lib/apple/types"
import { formatTotalDuration } from "@/lib/format"
import { useLocale, useT } from "@/lib/i18n/locale"

/** 플레이리스트 화면. Apple Music 플레이리스트(서버)와 내 플레이리스트(브라우저)가 같이 써요 */
export function PlaylistView({ playlist, curator }: { playlist: AmPlaylist; curator: string }) {
  const dict = useT()
  const t = dict.collection
  const locale = useLocale()
  const a = playlist.attributes
  if (!a) return null
  const tracks = songsToTracks(playlist.relationships?.tracks?.data)
  const seconds = tracks.reduce((sum, track) => sum + track.durationSec, 0)

  return (
    <>
      <CollectionHeader
        label={t.playlist}
        title={a.name}
        subtitle={a.curatorName ?? (playlist.type === "library-playlists" ? dict.library.myPlaylist : curator)}
        meta={[t.songs(tracks.length), seconds > 0 ? formatTotalDuration(seconds, locale) : undefined]}
        description={plainText(a.description?.short ?? a.description?.standard)}
        coverUrl={artworkUrl(a.artwork?.url, 800) ?? tracks[0]?.coverUrl}
        coverHue={hueFromId(playlist.id)}
        tracks={tracks}
        library={
          playlist.type === "playlists"
            ? { kind: "playlists", catalogId: playlist.id, appleMusicUrl: a.url }
            : {
                kind: "playlists",
                libraryId: playlist.id,
                canDelete: a.canDelete,
                ownPlaylist: a.canEdit,
                appleMusicUrl: a.url,
              }
        }
      />

      {tracks.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{t.emptyPlaylist}</p>
      ) : (
        <PlaylistTracks
          tracks={tracks}
          playlistId={playlist.id}
          editable={playlist.type === "library-playlists" && a.canEdit === true}
        />
      )}
    </>
  )
}
