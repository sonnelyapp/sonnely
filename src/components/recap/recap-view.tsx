"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { usePlayer } from "@/components/player/player-provider"
import { createPlaylist } from "@/lib/apple/library"
import { useT } from "@/lib/i18n/locale"
import { useYearListening } from "@/lib/listening/use-listening"
import type { Recap } from "@/lib/recap/recap"
import { useRecap } from "@/lib/recap/use-recap"
import { isPlayable } from "@/lib/types"
import { type PlaylistState, RecapCards } from "./recap-cards"
import { RecapShell } from "./recap-shell"
import { RecapMessage, RecapSignedOut } from "./recap-status"

/** True when the page before this one is ours, so going back does not leave Sonnely */
function openedInApp(): boolean {
  const { navigation } = window as unknown as { navigation?: { canGoBack: boolean } }
  if (navigation) return navigation.canGoBack
  // No Navigation API (older Safari): the document was loaded on another page, so a link brought us here
  const [entry] = performance.getEntriesByType("navigation")
  return entry !== undefined && new URL(entry.name).pathname !== window.location.pathname
}

function useCloseRecap() {
  const router = useRouter()
  const closing = useRef(false)
  useEffect(() => {
    closing.current = false
  }, [])
  return useCallback(() => {
    // A second Esc while the page is changing would go back twice
    if (closing.current) return
    closing.current = true
    if (openedInApp()) router.back()
    else router.replace("/stats")
  }, [router])
}

/** /recap: loads the recap and shows the cards, or why there are none */
export function RecapView() {
  const state = useRecap()
  const t = useT().recap
  const onClose = useCloseRecap()
  // Making a playlist reloads everything from Apple. Keep the open recap so the cards do not start over
  const [kept, setKept] = useState<Recap | null>(null)
  const signedOut = state.status === "signed-out" || state.status === "auth-expired"
  if (signedOut && kept) setKept(null)
  if (!kept && state.status === "done" && state.data) setKept(state.data)
  const recap = signedOut ? null : kept

  return (
    <RecapShell label={recap ? t.title(recap.year) : t.loading} onClose={onClose}>
      {recap ? (
        <LoadedRecap recap={recap} onClose={onClose} />
      ) : state.status === "loading" ? (
        <RecapMessage title={t.loading} busy onClose={onClose} />
      ) : state.status === "error" ? (
        <RecapMessage title={t.failed} action={{ label: t.retry, onClick: state.retry }} onClose={onClose} />
      ) : state.status === "done" ? (
        <RecapMessage title={t.emptyTitle} note={t.emptyNote} onClose={onClose} />
      ) : (
        <RecapSignedOut expired={state.status === "auth-expired"} onClose={onClose} />
      )}
    </RecapShell>
  )
}

function LoadedRecap({ recap, onClose }: { recap: Recap; onClose: () => void }) {
  const { music, authorized, libraryChanged } = useAppleMusic()
  const { current, isPlaying, loading, play, notice, notify } = usePlayer()
  const t = useT()
  const months = useYearListening(recap.year)
  const [thisYear] = useState(() => new Date().getFullYear())
  const { songs, year } = recap

  const isTopSong = current?.id === songs[0].id
  const active = isTopSong && (isPlaying || loading)
  const onOpenTopSong = useCallback(() => {
    // play() pauses a song that is already playing, and shows a notice when it cannot start one
    if (!music || !authorized || active || !isPlayable(songs[0])) return
    play(songs[0], songs)
  }, [music, authorized, active, play, songs])

  const [playlist, setPlaylist] = useState<PlaylistState>("idle")
  const making = useRef(false)
  const onMakePlaylist = useCallback(async () => {
    if (!music || making.current) return
    making.current = true
    setPlaylist("making")
    const name = t.recap.playlistName(year)
    try {
      await createPlaylist(music, name, songs)
      setPlaylist("made")
      notify(t.library.createdPlaylist(name))
      libraryChanged()
    } catch (error) {
      console.error(error)
      making.current = false
      setPlaylist("idle")
      notify(t.library.createFailed)
    }
  }, [music, t, year, songs, notify, libraryChanged])

  return (
    <RecapCards
      recap={recap}
      months={months}
      current={year === thisYear}
      playing={isTopSong && isPlaying && !loading}
      onOpenTopSong={onOpenTopSong}
      playlist={playlist}
      onMakePlaylist={onMakePlaylist}
      notice={notice}
      onNotice={notify}
      onClose={onClose}
    />
  )
}
