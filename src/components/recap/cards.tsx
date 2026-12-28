"use client"

import { Fragment } from "react"

import { CoverArt } from "@/components/cover-art"
import { artworkUrl } from "@/lib/apple/convert"
import { useLocale, useT } from "@/lib/i18n/locale"
import { INTL_LOCALE } from "@/lib/i18n/locale-script"
import type { CoverMosaic } from "@/lib/recap/cover-mosaic"
import type { Recap, RecapAlbum, RecapArtist } from "@/lib/recap/recap"
import { shortAlbum, shortTitle } from "@/lib/recap/titles"
import { busiestYears, fitColumns, labeledYears } from "@/lib/recap/year-columns"
import type { Track } from "@/lib/types"
import { MosaicYear, mosaicStyle } from "./mosaic-year"
import { LogoBars } from "./recap-status"
import styles from "./recap.module.css"
import { useFitText } from "./use-fit-text"

const HOUR_MS = 3_600_000
const MINUTE_MS = 60_000

/** "4 hours 12 minutes" as numbers, rounded down */
const split = (ms: number) => ({ hours: Math.floor(ms / HOUR_MS), minutes: Math.floor((ms % HOUR_MS) / MINUTE_MS) })

export function IntroCard({
  recap,
  current,
  mosaic,
  onStart,
}: {
  recap: Recap
  current: boolean
  mosaic: CoverMosaic | null
  onStart: () => void
}) {
  const t = useT().recap
  return (
    <>
      <div className={styles.introYear}>
        <MosaicYear year={recap.year} mosaic={mosaic} />
      </div>
      <div className={styles.introText}>
        <div>
          <h2>{t.intro(recap.year, current)}</h2>
          <p>{t.introNote(recap.songs.length)}</p>
        </div>
        <button type="button" onClick={onStart} className={styles.button}>
          {t.start}
        </button>
      </div>
    </>
  )
}

export function TopSongCard({
  song,
  year,
  current,
  playing,
}: {
  song: Track
  year: number
  current: boolean
  playing: boolean
}) {
  const t = useT().recap
  const title = shortTitle(song.title)
  const ref = useFitText(title)
  const album = [song.albumName && shortAlbum(song.albumName), song.releaseDate?.slice(0, 4)].filter(Boolean).join(", ")
  return (
    <>
      <CoverArt
        hue={song.coverHue}
        src={artworkUrl(song.artwork, 1200) ?? song.coverUrl}
        className={styles.songCover}
      />
      <div className={styles.songText}>
        <div>
          <p className={styles.kicker}>{t.topSong(year, current)}</p>
          <h2 ref={ref}>{title}</h2>
          <p className={styles.songArtist}>{song.artistName}</p>
          {album && <p className={styles.songAlbum}>{album}</p>}
        </div>
        <p role="status" className={styles.nowPlaying}>
          {playing && (
            <>
              <LogoBars />
              {t.nowPlaying}
            </>
          )}
        </p>
      </div>
    </>
  )
}

export function TopSongsCard({ songs, playlistButton }: { songs: Track[]; playlistButton: React.ReactNode }) {
  const t = useT().recap
  return (
    <>
      <h2>{t.topSongs}</h2>
      <ol>
        {songs.map((song, i) => (
          <li key={song.id}>
            <b>{i + 1}</b>
            <CoverArt hue={song.coverHue} src={artworkUrl(song.artwork, 300) ?? song.coverUrl} className={styles.cover} />
            <span>
              <strong>{shortTitle(song.title)}</strong>
              <em>{song.artistName}</em>
            </span>
          </li>
        ))}
      </ol>
      {playlistButton}
    </>
  )
}

export function ArtistCard({ artists, songTotal }: { artists: RecapArtist[]; songTotal: number }) {
  const t = useT().recap
  const [top, ...rest] = artists
  const ref = useFitText(top.name)
  return (
    <>
      {top.largeImageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- Apple's image server already sends the right size
        <img src={top.largeImageUrl} alt="" draggable={false} className={styles.artistPhoto} />
      )}
      <div className={styles.artistText}>
        <p className={styles.kicker}>{t.topArtist}</p>
        <h2 ref={ref}>{top.name}</h2>
        {top.songCount > 0 && <p className={styles.artistNote}>{t.artistSongs(top.songCount, songTotal)}</p>}
      </div>
      {rest.length > 0 && (
        <ol start={2}>
          {rest.map((artist, i) => (
            <li key={artist.id}>
              <span className={styles.artistFace}>
                {artist.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- see above
                  <img src={artist.imageUrl} alt="" draggable={false} />
                ) : (
                  <span aria-hidden>{[...artist.name][0]}</span>
                )}
              </span>
              <span className={styles.artistName}>
                <b>{i + 2}</b> {artist.name}
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}

export function AlbumsCard({ albums }: { albums: RecapAlbum[] }) {
  const t = useT().recap
  return (
    <>
      <h2>{t.topAlbums}</h2>
      <ol>
        {albums.map((album, i) => (
          <li key={album.id}>
            <CoverArt hue={album.coverHue} src={album.coverUrl} className={styles.cover} />
            <span>
              <strong>
                {i + 1}. {shortAlbum(album.title)}
              </strong>
              <em>{album.artistName === "Various Artists" ? t.variousArtists : album.artistName}</em>
            </span>
          </li>
        ))}
      </ol>
    </>
  )
}

/** Card space for the columns in --u units: beside and below the heading, and on a phone all below it */
const WIDE_AREA = { width: 90, height: 47.2, gap: 0.9, under: { width: 37, height: 14 } }
const TALL_AREA = { width: 38.7, height: 34, gap: 0.3 }

export function YearsCard({ recap, current, mosaic }: { recap: Recap; current: boolean; mosaic: CoverMosaic | null }) {
  const t = useT().recap
  const { year, years, songs, recentCount, oldest } = recap
  const heading = recentCount > 0 ? t.recentSongs(recentCount, songs.length, year, current) : t.releaseYears
  const ref = useFitText(heading, 0.6)
  const counts = years.map((y) => y.songs.length)
  const wide = fitColumns(counts, WIDE_AREA)
  const tall = fitColumns(counts, TALL_AREA)
  const labeled = labeledYears(years)
  const busiest = busiestYears(years)

  const countLabel = (y: number, count: number) => {
    if (y === busiest.first) return t.yearSongs(count)
    if (y !== busiest.second) return null
    // The taller column next to it leaves no room for a long label
    const label = t.yearSongs(count)
    return label.length <= 4 ? label : String(count)
  }

  return (
    <>
      <div className={styles.yearsText}>
        <h2 ref={ref}>{heading}</h2>
        {oldest?.releaseDate && (
          <p>{t.oldestSong(oldest.releaseDate.slice(0, 4), oldest.artistName, shortTitle(oldest.title))}</p>
        )}
      </div>
      <div
        role="img"
        aria-label={`${t.releaseYears}. ${years
          .filter((y) => y.songs.length > 0)
          .map((y) => `${y.andEarlier ? t.andEarlier(y.year) : y.year}: ${t.yearSongs(y.songs.length)}`)
          .join(", ")}`}
        className={styles.columns}
        style={
          {
            "--wide-pitch": wide.pitch,
            "--wide-row": wide.perRow,
            "--wide-rows": wide.rows,
            "--tall-pitch": tall.pitch,
            "--tall-row": tall.perRow,
            ...(mosaic && mosaicStyle(mosaic)),
          } as React.CSSProperties
        }
      >
        {years.map((y) => {
          const label = countLabel(y.year, y.songs.length)
          return (
            <div key={y.year}>
              {label && <b>{label}</b>}
              <div className={styles.stack}>
                {y.songs.map((rank) => {
                  const song = songs[rank]
                  const side = mosaic?.side ?? 1
                  return (
                    <i
                      key={rank}
                      title={`${shortTitle(song.title)} · ${song.artistName}`}
                      className={styles.tile}
                      data-filled={mosaic ? "" : undefined}
                      style={{
                        backgroundPosition: `${((rank % side) / (side - 1 || 1)) * 100}% ${
                          (Math.floor(rank / side) / (side - 1 || 1)) * 100
                        }%`,
                      }}
                    />
                  )
                })}
              </div>
              <span className={styles.axis} data-start={y.andEarlier ? "" : undefined}>
                {labeled.has(y.year) && (y.andEarlier ? t.andEarlier(y.year) : y.year)}
              </span>
            </div>
          )
        })}
      </div>
    </>
  )
}

export function TimeCard({ months, year, current }: { months: number[]; year: number; current: boolean }) {
  const t = useT()
  const locale = useLocale()
  const total = split(months.reduce((sum, ms) => sum + ms, 0))
  const most = Math.max(...months)
  const peak = months.lastIndexOf(most)
  const monthName = new Intl.DateTimeFormat(INTL_LOCALE[locale], { month: "short" })
  const bars = months.map((ms, i) => {
    const { hours, minutes } = split(ms)
    return { ms, name: monthName.format(new Date(year, i, 1)), time: t.recap.monthTime(hours, minutes) }
  })
  return (
    <>
      <p className={styles.kicker}>{t.recap.listened(year, current)}</p>
      <h2>
        {[
          [total.hours.toLocaleString(INTL_LOCALE[locale]), t.stats.hours],
          [String(total.minutes), t.stats.minutes],
        ].map(([value, unit]) => (
          <Fragment key={unit}>
            <span>
              {value}
              <small>{unit}</small>
            </span>{" "}
          </Fragment>
        ))}
      </h2>
      {/* A line is kept even when empty, so the bars stay where they are */}
      <p className={styles.nonstop}>
        {total.hours >= 24 && t.recap.nonstop(Math.floor(total.hours / 24), total.hours % 24)}
      </p>
      <div
        role="img"
        aria-label={bars.map((bar) => `${bar.name} ${bar.time}`).join(", ")}
        className={styles.bars}
      >
        {bars.map((bar, i) => (
          <div key={bar.name} title={`${bar.name} ${bar.time}`}>
            {i === peak && <b>{bar.time}</b>}
            <i style={{ "--share": bar.ms / most } as React.CSSProperties} />
            <span>{bar.name}</span>
          </div>
        ))}
      </div>
    </>
  )
}
