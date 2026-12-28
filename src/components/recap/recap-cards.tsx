"use client"

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { useT } from "@/lib/i18n/locale"
import type { CardColors } from "@/lib/recap/card-colors"
import type { Recap } from "@/lib/recap/recap"
import { cn } from "@/lib/utils"
import { AlbumsCard, ArtistCard, IntroCard, TimeCard, TopSongCard, TopSongsCard, YearsCard } from "./cards"
import { useCoverMosaic } from "./mosaic-year"
import { CloseButton, useTitlebar } from "./recap-shell"
import styles from "./recap.module.css"
import { SaveCard } from "./save-card"
import { useCardColors } from "./use-card-colors"

const HOUR_MS = 3_600_000

type CardId = "intro" | "song" | "songs" | "artist" | "albums" | "years" | "time" | "save"

/** Cards with a light background and dark text */
const BRIGHT: readonly CardId[] = ["albums", "time"]

export type PlaylistState = "idle" | "making" | "made"

export type RecapCardsProps = {
  recap: Recap
  /** Milliseconds listened in each month of the recap year. Null when nothing was recorded */
  months: number[] | null
  /** The recap is for the year we are in */
  current: boolean
  /** The top song can be heard right now */
  playing: boolean
  /** Called the first time the top song card opens */
  onOpenTopSong: () => void
  playlist: PlaylistState
  onMakePlaylist: () => void
  /** The player's message. Only the ones sent from here are shown */
  notice: string | null
  onNotice: (message: string) => void
  onClose: () => void
}

/** Cards that have something to show, in order */
function cardIds(recap: Recap, months: number[] | null): CardId[] {
  const listened = months?.reduce((sum, ms) => sum + ms, 0) ?? 0
  const shown: Record<CardId, boolean> = {
    intro: true,
    song: true,
    songs: true,
    artist: recap.artists.length > 0,
    albums: recap.albums.length > 0,
    years: recap.years.length > 0,
    time: listened >= HOUR_MS,
    save: true,
  }
  return (Object.keys(shown) as CardId[]).filter((id) => shown[id])
}

const colorStyle = ({ background, text, muted }: CardColors) =>
  ({ "--bg": background, "--ink": text, "--soft": muted }) as React.CSSProperties

/** Draws the recap from the data it is given. Loading and playback are in recap-view.tsx */
export const RecapCards = memo(function RecapCards({
  recap,
  months,
  current,
  playing,
  onOpenTopSong,
  playlist,
  onMakePlaylist,
  notice,
  onNotice,
  onClose,
}: RecapCardsProps) {
  const dict = useT()
  const t = dict.recap
  const mosaic = useCoverMosaic(recap.songs)
  const colors = useCardColors(recap)

  const ids = cardIds(recap, months)
  const total = ids.length
  // Kept by name, because the listening card can appear once its records are read
  const [picked, setPicked] = useState<CardId>("intro")
  const card = ids.includes(picked) ? picked : "save"
  const index = ids.indexOf(card)
  const bright = BRIGHT.includes(card)
  const stageRef = useTitlebar(bright)

  const songOpened = useRef(false)
  const go = useCallback(
    (id: CardId | undefined) => {
      if (!id) return
      setPicked(id)
      if (id !== "song" || songOpened.current) return
      songOpened.current = true
      onOpenTopSong()
    },
    [onOpenTopSong]
  )
  const previous = ids[index - 1]
  const next = ids[index + 1]

  // Next hides a left page instead of removing it, so the next visit would open on the old card
  useLayoutEffect(
    () => () => {
      songOpened.current = false
      setPicked("intro")
    },
    []
  )

  useEffect(() => {
    // RecapShell keeps the arrow keys away from the player
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing) return
      if (e.key === "ArrowLeft") go(previous)
      else if (e.key === "ArrowRight") go(next)
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [go, previous, next])

  // A pressed button disappears with its card. Move the focus on so the keyboard does not start over
  const cardsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const shown = cardsRef.current?.querySelector<HTMLElement>("[data-active]")
    const focused = document.activeElement
    if (!shown || shown.contains(focused)) return
    if (focused === document.body || cardsRef.current?.contains(focused)) shown.focus({ preventScroll: true })
  }, [card])

  const [ownNotice, setOwnNotice] = useState<string | null>(null)
  const say = (message: string) => {
    setOwnNotice(message)
    onNotice(message)
  }
  const { createdPlaylist, createFailed } = dict.library
  const playlistNotices = [createdPlaylist(t.playlistName(recap.year)), createFailed]
  const shownNotice = notice && (notice === ownNotice || playlistNotices.includes(notice)) ? notice : null

  const playlistButton = (ghost: boolean) => (
    <button
      type="button"
      onClick={playlist === "idle" ? onMakePlaylist : undefined}
      aria-disabled={playlist !== "idle"}
      className={cn(styles.button, ghost && styles.ghost)}
    >
      {playlist === "made"
        ? t.playlistMade
        : playlist === "making"
          ? dict.library.creating
          : t.makePlaylist(recap.songs.length)}
    </button>
  )

  const cards: Record<CardId, { label: string; className: string; style?: React.CSSProperties; body: React.ReactNode }> = {
    intro: {
      label: t.title(recap.year),
      className: styles.intro,
      body: <IntroCard recap={recap} current={current} mosaic={mosaic} onStart={() => go(next)} />,
    },
    song: {
      label: t.topSong(recap.year, current),
      className: styles.song,
      style: colorStyle(colors.song),
      body: <TopSongCard song={recap.songs[0]} year={recap.year} current={current} playing={playing} />,
    },
    songs: {
      label: t.topSongs,
      className: styles.songs,
      style: colorStyle(colors.songs),
      body: <TopSongsCard songs={recap.songs.slice(0, 5)} playlistButton={playlistButton(false)} />,
    },
    artist: {
      label: t.topArtist,
      className: styles.artist,
      body: recap.artists.length > 0 && (
        <ArtistCard artists={recap.artists.slice(0, 5)} songTotal={recap.songs.length} />
      ),
    },
    albums: {
      label: t.topAlbums,
      className: styles.albums,
      body: <AlbumsCard albums={recap.albums.slice(0, 5)} />,
    },
    years: {
      label: t.releaseYears,
      className: styles.years,
      body: <YearsCard recap={recap} current={current} mosaic={mosaic} />,
    },
    time: {
      label: t.listened(recap.year, current),
      className: styles.time,
      style: colorStyle(colors.time),
      body: months && <TimeCard months={months} year={recap.year} current={current} />,
    },
    save: {
      label: t.saveTitle,
      className: styles.save,
      body: (
        <SaveCard
          recap={recap}
          mosaic={mosaic}
          playlistButton={playlistButton(true)}
          onNotice={say}
          onRestart={() => go("intro")}
        />
      ),
    },
  }

  return (
    <div ref={stageRef} className={styles.stage} data-bright={bright ? "" : undefined}>
      <header
        data-drag
        data-card={card}
        className={cn(styles.head, "desktop-caption-inset desktop-traffic-inset")}
      >
        <CloseButton onClose={onClose} />
        <div className={styles.segments}>
          {ids.map((id, i) => (
            <button
              key={id}
              type="button"
              onClick={() => go(id)}
              aria-label={`${t.card(i + 1, total)}: ${cards[id].label}`}
              aria-current={id === card ? "step" : undefined}
              title={cards[id].label}
              data-on={i <= index ? "" : undefined}
            />
          ))}
        </div>
        {/* aria-disabled instead of disabled, so the focus stays on the button at the ends */}
        <button
          type="button"
          onClick={() => go(previous)}
          aria-disabled={!previous}
          aria-label={t.previous}
          title={t.previous}
          className={styles.icon}
        >
          <ChevronLeft aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => go(next)}
          aria-disabled={!next}
          aria-label={t.next}
          title={t.next}
          className={styles.icon}
        >
          <ChevronRight aria-hidden />
        </button>
      </header>

      <p aria-live="polite" className="sr-only">
        {`${t.card(index + 1, total)}: ${cards[card].label}`}
      </p>

      <div ref={cardsRef}>
        {ids.map((id) => {
          const { label, className, style, body } = cards[id]
          return (
            <section
              key={id}
              aria-label={label}
              tabIndex={-1}
              inert={id !== card}
              data-active={id === card ? "" : undefined}
              className={cn(styles.card, className)}
              style={style}
            >
              {body}
            </section>
          )
        })}
      </div>

      {shownNotice && (
        <p role="status" className={styles.notice}>
          {shownNotice}
        </p>
      )}
    </div>
  )
})
