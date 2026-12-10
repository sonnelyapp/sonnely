import { CollectionHeader } from "@/components/collection/collection-header"
import { TrackRow } from "@/components/track/track-row"
import { artworkUrl, hueFromId, plainText, songsToTracks } from "@/lib/apple/convert"
import type { AmPlaylist } from "@/lib/apple/types"
import { formatTotalDuration } from "@/lib/format"

/** 플레이리스트 화면. Apple Music 플레이리스트(서버)와 내 플레이리스트(브라우저)가 같이 써요 */
export function PlaylistView({ playlist, curator }: { playlist: AmPlaylist; curator: string }) {
  const a = playlist.attributes
  if (!a) return null
  const tracks = songsToTracks(playlist.relationships?.tracks?.data)
  const seconds = tracks.reduce((sum, t) => sum + t.durationSec, 0)

  return (
    <>
      <CollectionHeader
        label="플레이리스트"
        title={a.name}
        subtitle={a.curatorName ?? curator}
        meta={[`${tracks.length}곡`, seconds > 0 ? formatTotalDuration(seconds) : undefined]}
        description={plainText(a.description?.short ?? a.description?.standard)}
        coverUrl={artworkUrl(a.artwork?.url, 800) ?? tracks[0]?.coverUrl}
        coverHue={hueFromId(playlist.id)}
        tracks={tracks}
        library={
          playlist.type === "playlists"
            ? { kind: "playlists", catalogId: playlist.id }
            : { kind: "playlists", libraryId: playlist.id, canDelete: a.canDelete, ownPlaylist: a.canEdit }
        }
      />

      {tracks.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">아직 곡이 없어요.</p>
      ) : (
        <ol className="flex flex-col">
          {tracks.map((t, i) => (
            <TrackRow key={`${t.libraryId ?? t.id}-${i}`} track={t} queue={tracks} position={i} />
          ))}
        </ol>
      )}
    </>
  )
}
