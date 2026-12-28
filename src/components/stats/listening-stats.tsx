"use client"

import Link from "next/link"
import { useMemo, useState } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { CoverArt } from "@/components/cover-art"
import { usePlayer } from "@/components/player/player-provider"
import { RecapBanner } from "@/components/recap/recap-banner"
import { useFitText } from "@/components/recap/use-fit-text"
import { albumHref } from "@/lib/format"
import { type Dictionary, useLocale, useT } from "@/lib/i18n/locale"
import { LISTENING_RECORDS_FROM, canRecordListening } from "@/lib/listening/config"
import type { ListeningRange, ListeningSong } from "@/lib/listening/types"
import { useListening, useRecording } from "@/lib/listening/use-listening"
import { shortTitle } from "@/lib/recap/titles"
import { isPlayable, type Track } from "@/lib/types"

import styles from "./stats.module.css"

/** Bars are at least drawn against this much, so one minute does not fill the chart */
const MIN_SCALE_MS = 10 * 60_000

type Copy = Dictionary["stats"]

function duration(ms: number, t: Copy) {
  const minutes = Math.floor(ms / 60_000)
  const hours = Math.floor(minutes / 60)
  if (ms > 0 && !minutes) return <>{Math.max(1, Math.floor(ms / 1000))}<small>{t.seconds}</small></>
  return (
    <>
      {hours > 0 && <>{hours}<small>{t.hours}</small>{" "}</>}
      {minutes % 60}<small>{t.minutes}</small>
    </>
  )
}

function Bars({ bars, range }: { bars: { date: Date; ms: number }[]; range: ListeningRange }) {
  const t = useT().stats
  const locale = useLocale()
  const max = Math.max(...bars.map(bar => bar.ms))
  const peak = bars.findIndex(bar => bar.ms === max)
  const format = new Intl.DateTimeFormat(locale, range === "year" ? { month: "short" } : { weekday: "short" })
  const day = new Intl.DateTimeFormat(locale, { day: "numeric" })
  const full = new Intl.DateTimeFormat(locale, range === "year"
    ? { month: "long" } : { month: "long", day: "numeric", weekday: "long" })

  return (
    <ol className={styles.bars} data-range={range} aria-label={t.ranges[range]}>
      {bars.map(({ date, ms }, index) => (
        <li key={index} tabIndex={0} data-peak={max > 0 && index === peak}>
          <span className="sr-only">{full.format(date)} {duration(ms, t)}</span>
          <div className={styles.bar} aria-hidden style={{ height: `${ms / Math.max(max, MIN_SCALE_MS) * 100}%` }}>
            <b>
              {range === "month" && <span>{day.format(date)} · </span>}
              {duration(ms, t)}
            </b>
          </div>
          <span aria-hidden className={styles.caption}>
            {range === "month" ? (index % 5 === 0 ? index + 1 : "") : format.format(date)}
          </span>
        </li>
      ))}
    </ol>
  )
}

function SongLink({ song, children }: { song: ListeningSong; children: React.ReactNode }) {
  const { music } = useAppleMusic()
  const { queue, play } = usePlayer()
  const { id } = song
  const library = id.startsWith("i.")
  const queued = useMemo(() => queue.find(track => track.id === id), [queue, id])
  const track: Track = queued ?? {
    ...song,
    durationSec: 0,
    explicit: false,
    playParams: library || /^\d+$/.test(id) ? { id, kind: "song", isLibrary: library } : undefined,
  }

  if (music && !music.previewOnly && isPlayable(track)) {
    return <button className={styles.song} onClick={() => play(track)}>{children}</button>
  }
  return <Link className={styles.song} href={albumHref(track)}>{children}</Link>
}

function LeadTitle({ title }: { title: string }) {
  const ref = useFitText(title, 0.55)
  return <strong ref={ref}>{title}</strong>
}

/** The most played song with a big cover, and the next ones in a row below it */
function TopSongs({ top }: { top: { song: ListeningSong; ms: number }[] }) {
  const t = useT().stats
  return (
    <ol className={styles.songs}>
      {top.map(({ song, ms }, index) => (
        <li key={song.id}>
          <SongLink song={song}>
            <CoverArt hue={song.coverHue} src={song.coverUrl} />
            {index === 0 ? (
              <span className={styles.lead}>
                <span>{t.first}</span>
                <LeadTitle title={shortTitle(song.title)} />
                <span className="truncate">{song.artistName}</span>
                <b>{duration(ms, t)}</b>
              </span>
            ) : (
              <>
                <strong className="truncate">{shortTitle(song.title)}</strong>
                <span className="truncate">{duration(ms, t)}</span>
              </>
            )}
          </SongLink>
        </li>
      ))}
    </ol>
  )
}

export function ListeningStats() {
  const t = useT().stats
  const locale = useLocale()
  const [selected, setRange] = useState<ListeningRange>("week")
  const recording = useRecording()
  const { today, summary, songs, unavailable, range } = useListening(selected)
  const formatDate = (date: string) => new Date(date + "T12:00:00").toLocaleDateString(locale, {
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric", month: "long", day: "numeric",
  })
  const status = recording && today && !recording.enabled ? t.off
    : today && !canRecordListening(today, location.hostname)
      ? LISTENING_RECORDS_FROM ? t.startsOn(formatDate(LISTENING_RECORDS_FROM)) : t.notStarted
      : ""

  return (
    <div className={styles.page}>
      <h1>{t.title}</h1>
      <div className={styles.recap}><RecapBanner /></div>
      {unavailable || recording === null ? <p role="status">{t.unavailable}</p> : recording && summary && songs && (
        <>
          {status && <p role="status" className={styles.notice}>{status}</p>}
          {summary.total > 0 ? (
            <div className={styles.grid}>
              <section>
                <p className={styles.muted}>{t.since(formatDate(summary.since))}</p>
                <p className={styles.total}>{duration(summary.total, t)}</p>
                <div className={styles.tabs}>
                  {(["week", "month", "year"] as const).map(id => (
                    <button key={id} aria-pressed={range === id} onClick={() => setRange(id)}>
                      {t.ranges[id]}
                    </button>
                  ))}
                  <b aria-live="polite">{duration(summary.subtotal, t)}</b>
                </div>
                <Bars key={range} bars={summary.bars} range={range} />
              </section>
              <section>
                <h2>{t.topSongs[range]}</h2>
                {!summary.top.length && <p className={styles.empty}>{t.emptyRange}</p>}
                <TopSongs top={summary.top.flatMap(({ id, ms }) => {
                  const song = songs.get(id)
                  return song ? [{ song, ms }] : []
                })} />
              </section>
            </div>
          ) : !status && (
            <section>
              <h2>{t.emptyTitle}</h2>
              <p className={styles.empty}>{t.emptyNote}</p>
            </section>
          )}
          <p className={styles.footer}>{t.onDevice}</p>
        </>
      )}
    </div>
  )
}
