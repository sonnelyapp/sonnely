"use client"

import { useEffect, useRef, useState } from "react"
import { ListChecks } from "lucide-react"

import { CollectionHeader } from "@/components/collection/collection-header"
import { PlaylistTracks } from "@/components/collection/playlist-tracks"
import { usePlayer } from "@/components/player/player-provider"
import { artworkUrl, hueFromId, plainText, songsToTracks } from "@/lib/apple/convert"
import type { AmPlaylist } from "@/lib/apple/types"
import { formatTotalDuration } from "@/lib/format"
import { useLocale, useT } from "@/lib/i18n/locale"
import { isPlayable } from "@/lib/types"

/** 플레이리스트 화면. Apple Music 플레이리스트(서버)와 내 플레이리스트(브라우저)가 같이 써요 */
export function PlaylistView({ playlist, curator }: { playlist: AmPlaylist; curator: string }) {
  const dict = useT()
  const t = dict.collection
  const locale = useLocale()
  const { dismissNotice } = usePlayer()
  // The playlist being picked from, so that showing another playlist leaves the mode
  const [selectingId, setSelectingId] = useState<string | null>(null)
  const selecting = selectingId === playlist.id
  const selectRef = useRef<HTMLButtonElement>(null)
  // Effects are cleaned up when Next keeps this page hidden after navigating away: end the mode then
  useEffect(() => () => setSelectingId(null), [])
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
        playActions={
          tracks.length > 0 && (
            <button
              ref={selectRef}
              type="button"
              onClick={() => {
                // A notice still on screen would sit on top of the bottom bar's buttons
                dismissNotice()
                setSelectingId(selecting ? null : playlist.id)
              }}
              aria-pressed={selecting}
              disabled={!tracks.some(isPlayable)}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-muted px-4 text-sm font-semibold outline-none transition-colors hover:bg-muted-foreground/20 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:hover:bg-muted aria-pressed:bg-muted-foreground/20 [&_svg]:size-4"
            >
              <ListChecks />
              {t.pickSongs}
            </button>
          )
        }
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
          selecting={selecting}
          onSelectingEnd={(restoreFocus) => {
            setSelectingId(null)
            // Keyboard users go back to where they started; after a click, Space should keep meaning play/pause
            if (restoreFocus) selectRef.current?.focus({ preventScroll: true })
          }}
        />
      )}
    </>
  )
}
