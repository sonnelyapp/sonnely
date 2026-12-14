"use client"

import { CollectionHeader } from "@/components/collection/collection-header"
import { TrackRow } from "@/components/track/track-row"
import { albumTracks, artworkUrl, hueFromId, plainText } from "@/lib/apple/convert"
import type { AmAlbum } from "@/lib/apple/types"
import { formatReleaseDate, formatTotalDuration, releaseYear } from "@/lib/format"
import { useLocale, useT } from "@/lib/i18n/locale"

/** 앨범 화면. 카탈로그 앨범(서버)과 내 보관함 앨범(브라우저)이 같이 써요 */
export function AlbumView({ album, highlight }: { album: AmAlbum; highlight?: string }) {
  const t = useT().collection
  const locale = useLocale()
  const a = album.attributes
  if (!a) return null
  const tracks = albumTracks(album)
  const seconds = tracks.reduce((sum, track) => sum + track.durationSec, 0)
  // 보관함 앨범의 아티스트 아이디는 보관함 것이라 아티스트 페이지로 못 가요
  const artistId = album.type === "albums" ? album.relationships?.artists?.data[0]?.id : undefined
  const discs = new Set(tracks.map((t) => t.discNumber ?? 1))
  const multiDisc = discs.size > 1

  return (
    <>
      <CollectionHeader
        label={a.isSingle ? t.single : t.album}
        title={a.name}
        subtitle={a.artistName}
        subtitleHref={artistId ? `/artist/${artistId}` : `/search?q=${encodeURIComponent(a.artistName)}`}
        meta={[
          a.genreNames?.find((g) => g !== "음악" && g !== "Music"),
          releaseYear(a.releaseDate),
          t.songs(tracks.length),
          seconds > 0 ? formatTotalDuration(seconds, locale) : undefined,
        ]}
        description={plainText(a.editorialNotes?.short ?? a.editorialNotes?.standard)}
        coverUrl={artworkUrl(a.artwork?.url, 800)}
        coverHue={hueFromId(album.id)}
        explicit={a.contentRating === "explicit"}
        library={
          album.type === "albums"
            ? { kind: "albums", catalogId: album.id, appleMusicUrl: a.url }
            : { kind: "albums", catalogId: a.playParams?.catalogId, libraryId: album.id, appleMusicUrl: a.url }
        }
        tracks={tracks}
      />

      <div className="flex flex-col gap-4">
        {[...discs].map((disc) => (
          <section key={disc} className="flex flex-col">
            {multiDisc && <h2 className="px-2 pb-1 text-sm font-bold text-muted-foreground">{t.disc(disc)}</h2>}
            <ol className="flex flex-col">
              {tracks
                .filter((t) => (t.discNumber ?? 1) === disc)
                .map((t, i) => (
                  <TrackRow
                    key={t.libraryId ?? t.id}
                    track={t}
                    queue={tracks}
                    number={t.trackNumber ?? i + 1}
                    showAlbum={false}
                    highlight={highlight !== undefined && highlight === t.id}
                  />
                ))}
            </ol>
          </section>
        ))}
      </div>

      <footer className="flex flex-col gap-1 text-xs text-muted-foreground">
        {a.releaseDate && <p>{formatReleaseDate(a.releaseDate, locale)}</p>}
        {a.copyright && <p>{a.copyright}</p>}
      </footer>
    </>
  )
}
