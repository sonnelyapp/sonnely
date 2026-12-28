"use client"

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"

import { artworkUrl } from "@/lib/apple/convert"
import { useT } from "@/lib/i18n/locale"
import { type CoverMosaic, loadCoverMosaic } from "@/lib/recap/cover-mosaic"
import type { Recap } from "@/lib/recap/recap"
import { shortTitle } from "@/lib/recap/titles"
import styles from "./recap.module.css"
import {
  downloadBlob,
  renderShareImage,
  SHARE_HEIGHT,
  SHARE_WIDTH,
  type ShareContent,
  type ShareList,
  toPng,
} from "./share-image"

const subscribeNever = () => () => {}
const isMacApp = () => document.documentElement.dataset.desktop === "darwin"

/** The top song, then the top albums. Skips the album of the top song, which has the same cover */
function shareCovers({ songs, albums }: Recap): ShareContent["covers"] {
  const [top, ...rest] = songs
  const fromSong = (track: typeof top) => ({
    url: artworkUrl(track.artwork, 400) ?? track.coverUrl,
    hue: track.coverHue,
  })
  return [
    fromSong(top),
    ...albums.filter((a) => a.id !== top.albumId).map((a) => ({ url: a.coverUrl, hue: a.coverHue })),
    ...rest.map(fromSong),
  ].slice(0, 3)
}

const listLabel = ({ heading, names }: ShareList) =>
  names.length > 0 ? `${heading}: ${names.map((name, i) => `${i + 1}. ${name}`).join(", ")}` : ""

export function SaveCard({
  recap,
  mosaic,
  playlistButton,
  onNotice,
  onRestart,
}: {
  recap: Recap
  mosaic: CoverMosaic | null
  playlistButton: React.ReactNode
  onNotice: (message: string) => void
  onRestart: () => void
}) {
  const t = useT().recap
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // The Mac app's web view cannot download files
  const copies = useSyncExternalStore(subscribeNever, isMacApp, () => false)
  const [busy, setBusy] = useState(false)

  const content = useMemo<ShareContent>(
    () => ({
      year: recap.year,
      songs: { heading: t.topSongs, names: recap.songs.slice(0, 5).map((s) => shortTitle(s.title)) },
      artists: { heading: t.topArtists, names: recap.artists.slice(0, 5).map((a) => a.name) },
      covers: shareCovers(recap),
    }),
    [recap, t]
  )

  useEffect(() => {
    let alive = true
    renderShareImage(content, mosaic)
      .then((picture) => {
        if (alive) canvasRef.current?.getContext("2d")?.drawImage(picture, 0, 0)
      })
      .catch((error: unknown) => console.error(error))
    return () => {
      alive = false
    }
  }, [content, mosaic])

  const onSave = async () => {
    if (busy) return
    setBusy(true)
    try {
      const png = loadCoverMosaic(recap.songs)
        .then((covers) => renderShareImage(content, covers))
        .then(toPng)
      // Safari only allows this inside the click, so the picture is handed over as a promise
      if (copies) await navigator.clipboard.write([new ClipboardItem({ "image/png": png })])
      else downloadBlob(await png, `Sonnely ${recap.year}.png`)
      onNotice(copies ? t.copiedImage : t.savedImage)
    } catch (error) {
      console.error(error)
      onNotice(copies ? t.copyFailed : t.saveFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <canvas
        ref={canvasRef}
        width={SHARE_WIDTH}
        height={SHARE_HEIGHT}
        role="img"
        aria-label={[t.title(recap.year), listLabel(content.songs), listLabel(content.artists)].filter(Boolean).join(". ")}
        className={styles.share}
      />
      <div className={styles.saveText}>
        <h2>{t.saveTitle}</h2>
        <p>{copies ? t.copyNote : t.saveNote}</p>
        <button type="button" onClick={onSave} aria-disabled={busy} className={styles.button}>
          {copies ? (busy ? t.copyingImage : t.copyImage) : busy ? t.savingImage : t.saveImage}
        </button>
        {playlistButton}
        <button type="button" onClick={onRestart} className={styles.link}>
          {t.restart}
        </button>
      </div>
    </>
  )
}
