"use client"

import Link from "next/link"
import { useRef, useState } from "react"

import { Menu } from "@base-ui/react/menu"
import {
  Check,
  ChevronRight,
  Disc3,
  Link2,
  Ellipsis,
  Heart,
  ListEnd,
  ListMinus,
  ListPlus,
  ListStart,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { AppleMusicMark } from "@/components/apple/apple-music-mark"
import { NewPlaylistDialog } from "@/components/library/new-playlist-dialog"
import { RemoveFromLibraryDialog } from "@/components/library/remove-from-library-dialog"
import { usePlayer } from "@/components/player/player-provider"
import {
  addToPlaylist,
  addTrackToLibrary,
  getEditablePlaylists,
  isLoved,
  isTrackInLibrary,
  removeTrackFromLibrary,
  setLoved,
} from "@/lib/apple/library"
import { copyText, trackAppleMusicUrl } from "@/lib/apple/share-link"
import { albumHref, artistHref } from "@/lib/format"
import { useT } from "@/lib/i18n/locale"
import { isPlayable, type Track } from "@/lib/types"
import { cn } from "@/lib/utils"

export const menuPopupClass = cn(
  "min-w-56 rounded-xl bg-popover p-1 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none",
  "max-h-[min(var(--available-height),22rem)] overflow-y-auto",
  "origin-(--transform-origin) transition-[scale,opacity] duration-150",
  "data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0"
)

export const menuItemClass = cn(
  "flex h-9 w-full cursor-default items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none select-none",
  "data-[highlighted]:bg-muted data-[popup-open]:bg-muted data-[disabled]:opacity-50",
  "[&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
)

type Playlist = { id: string; name: string }

/**
 * 곡 줄 끝의 ⋯ 메뉴: 다음에 재생·나중에 재생, 보관함에 추가·삭제, 좋아요, 플레이리스트에 담기, 앨범·아티스트로 가기.
 * 열 때마다 이 곡이 보관함에 있는지, 좋아요했는지, 담을 수 있는 내 플레이리스트를 새로 물어봐요.
 */
export function TrackMenu({
  track,
  className,
  onRemoveFromPlaylist,
}: {
  track: Track
  className?: string
  /** 내 플레이리스트 화면에서만: "이 플레이리스트에서 빼기" */
  onRemoveFromPlaylist?: () => void
}) {
  const { status, music, authorized, connect, libraryChanged } = useAppleMusic()
  const { notify, playNext, playLater } = usePlayer()
  const t = useT()
  const [inLibrary, setInLibrary] = useState<boolean | null>(null)
  const [loved, setLovedState] = useState<boolean | null>(null)
  const [playlists, setPlaylists] = useState<Playlist[] | null>(null)
  const [creating, setCreating] = useState(false)
  const [removing, setRemoving] = useState(false)
  /** 메뉴가 다 닫히고 나서 창을 열어요 (메뉴가 포커스를 되돌리며 창을 덮지 않게) */
  const afterClose = useRef<"create" | "remove" | null>(null)

  const ready = authorized && music !== null
  const canSave = ready && isPlayable(track)

  /** Counts menu loads so a late response from an earlier open cannot replace the latest one */
  const loadId = useRef(0)

  const load = () => {
    if (!music || !canSave) return
    const id = ++loadId.current
    setInLibrary(null)
    setLovedState(null)
    setPlaylists(null)
    isTrackInLibrary(music, track).then(
      (value) => id === loadId.current && setInLibrary(value),
      () => id === loadId.current && setInLibrary(false)
    )
    isLoved(music, track).then(
      (value) => id === loadId.current && setLovedState(value),
      () => id === loadId.current && setLovedState(false)
    )
    getEditablePlaylists(music).then(
      (value) => id === loadId.current && setPlaylists(value),
      () => id === loadId.current && setPlaylists([])
    )
  }

  const run = async (action: () => Promise<unknown>, done: string, changesLibrary = true) => {
    try {
      await action()
      if (changesLibrary) libraryChanged()
      notify(done)
    } catch (error) {
      console.error(error)
      notify(t.notices.updateFailed)
    }
  }

  const shareUrl = trackAppleMusicUrl(track)
  const copyLink = () => {
    if (!shareUrl) return
    copyText(shareUrl).then(
      () => notify(t.track.linkCopied),
      (error) => {
        console.error(error)
        notify(t.track.linkCopyFailed)
      }
    )
  }

  const toggleLove = () => {
    if (!music || loved === null) return
    const next = !loved
    void run(() => setLoved(music, track, next), next ? t.track.loved : t.track.unloved, false)
  }

  return (
    <>
      <Menu.Root
        onOpenChange={(open) => open && load()}
        onOpenChangeComplete={(open) => {
          if (open || !afterClose.current) return
          if (afterClose.current === "create") setCreating(true)
          else setRemoving(true)
          afterClose.current = null
        }}
      >
        <Menu.Trigger
          aria-label={t.track.more(track.title)}
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[popup-open]:bg-muted data-[popup-open]:text-foreground [&_svg]:size-4",
            className
          )}
        >
          <Ellipsis />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner side="bottom" align="end" sideOffset={4} collisionPadding={8} className="z-50">
            <Menu.Popup className={menuPopupClass}>
              <Menu.Item className={menuItemClass} disabled={!isPlayable(track)} onClick={() => playNext(track)}>
                <ListStart />
                {t.track.playNext}
              </Menu.Item>
              <Menu.Item className={menuItemClass} disabled={!isPlayable(track)} onClick={() => playLater(track)}>
                <ListEnd />
                {t.track.playLater}
              </Menu.Item>
              {onRemoveFromPlaylist && (
                <Menu.Item className={menuItemClass} onClick={onRemoveFromPlaylist}>
                  <ListMinus />
                  {t.track.removeFromPlaylist}
                </Menu.Item>
              )}
              <Menu.Separator className="mx-2 my-1 h-px bg-border" />

              {status === "ready" && !authorized && (
                <Menu.Item className={menuItemClass} onClick={() => void connect()}>
                  <AppleMusicMark />
                  {t.track.connectToSave}
                </Menu.Item>
              )}

              {ready && (
                <>
                  {inLibrary ? (
                    <>
                      <Menu.Item className={menuItemClass} disabled>
                        <Check />
                        {t.track.inLibrary}
                      </Menu.Item>
                      <Menu.Item
                        className={menuItemClass}
                        onClick={() => {
                          afterClose.current = "remove"
                        }}
                      >
                        <Trash2 />
                        {t.track.removeFromLibrary}
                      </Menu.Item>
                    </>
                  ) : (
                    <Menu.Item
                      className={menuItemClass}
                      disabled={!canSave || inLibrary === null}
                      onClick={() =>
                        music && void run(() => addTrackToLibrary(music, track), t.track.addedToLibrary)
                      }
                    >
                      <Plus />
                      {t.track.addToLibrary}
                    </Menu.Item>
                  )}

                  <Menu.Item
                    className={menuItemClass}
                    disabled={!canSave || loved === null}
                    onClick={toggleLove}
                  >
                    <Heart className={cn(loved && "fill-primary text-primary!")} />
                    {loved ? t.track.unfavorite : t.track.favorite}
                  </Menu.Item>

                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger className={menuItemClass} disabled={!canSave}>
                      <ListPlus />
                      {t.track.addToPlaylist}
                      <ChevronRight className="ml-auto" />
                    </Menu.SubmenuTrigger>
                    <Menu.Portal>
                      <Menu.Positioner side="right" align="start" sideOffset={-4} collisionPadding={8} className="z-50">
                        <Menu.Popup className={menuPopupClass}>
                          <Menu.Item
                            className={menuItemClass}
                            onClick={() => {
                              afterClose.current = "create"
                            }}
                          >
                            <Plus />
                            {t.track.newPlaylist}
                          </Menu.Item>
                          {playlists === null ? (
                            <div className="px-2.5 py-2 text-xs text-muted-foreground">{t.track.loading}</div>
                          ) : (
                            playlists.length > 0 && (
                              <>
                                <Menu.Separator className="mx-2 my-1 h-px bg-border" />
                                {playlists.map((playlist) => (
                                  <Menu.Item
                                    key={playlist.id}
                                    className={menuItemClass}
                                    onClick={() =>
                                      music &&
                                      void run(
                                        () => addToPlaylist(music, playlist.id, [track]),
                                        t.track.addedToPlaylist(playlist.name)
                                      )
                                    }
                                  >
                                    <span className="truncate">{playlist.name}</span>
                                  </Menu.Item>
                                ))}
                              </>
                            )
                          )}
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
                </>
              )}

              {(ready || status === "ready") && <Menu.Separator className="mx-2 my-1 h-px bg-border" />}

              {track.albumId && (
                <Menu.LinkItem className={menuItemClass} render={<Link href={albumHref(track)} />}>
                  <Disc3 />
                  {t.track.goToAlbum}
                </Menu.LinkItem>
              )}
              <Menu.LinkItem className={menuItemClass} render={<Link href={artistHref(track)} />}>
                <UserRound />
                {t.track.goToArtist}
              </Menu.LinkItem>
              {shareUrl && (
                <Menu.Item className={menuItemClass} onClick={copyLink}>
                  <Link2 />
                  {t.track.copyLink}
                </Menu.Item>
              )}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      {creating && <NewPlaylistDialog tracks={[track]} onClose={() => setCreating(false)} />}
      {removing && (
        <RemoveFromLibraryDialog
          name={track.title}
          detail={track.artistName}
          remove={(mk) => removeTrackFromLibrary(mk, track)}
          onClose={() => setRemoving(false)}
        />
      )}
    </>
  )
}
