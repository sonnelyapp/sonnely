"use client"

import Link from "next/link"
import { type ReactElement, useRef, useState } from "react"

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
import { usePlayer } from "@/components/player/player-context"
import { menuItemClass, menuPopupClass } from "@/components/ui/menu-styles"
import { useCopyLink } from "@/components/use-copy-link"
import {
  addToPlaylist,
  addTrackToLibrary,
  getEditablePlaylists,
  isLoved,
  isTrackInLibrary,
  removeTrackFromLibrary,
  setLoved,
} from "@/lib/apple/library"
import { trackAppleMusicUrl } from "@/lib/apple/share-link"
import { albumHref, artistHref } from "@/lib/format"
import { useT } from "@/lib/i18n/locale"
import { isPlayable, type Track } from "@/lib/types"
import { cn } from "@/lib/utils"

type Playlist = { id: string; name: string }

export function TrackMenu({
  track,
  className,
  trigger,
  onRemoveFromPlaylist,
}: {
  track: Track
  className?: string
  /** Button in the settings panel of the now playing screen. The menu then opens upward, above that panel */
  trigger?: ReactElement
  onRemoveFromPlaylist?: () => void
}) {
  const { status, music, authorized, connect, libraryChanged } = useAppleMusic()
  const { notify, playNext, playLater } = usePlayer()
  const t = useT()
  const layer = trigger ? "np-dark z-[80]" : "z-50"
  const [inLibrary, setInLibrary] = useState<boolean | null>(null)
  const [loved, setLovedState] = useState<boolean | null>(null)
  const [playlists, setPlaylists] = useState<Playlist[] | null>(null)
  const [creating, setCreating] = useState(false)
  const [removing, setRemoving] = useState(false)
  // Wait for the menu to restore focus before opening a dialog.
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

  const copyLink = useCopyLink(trackAppleMusicUrl(track))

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
        {trigger ? (
          <Menu.Trigger render={trigger} />
        ) : (
          <Menu.Trigger
            aria-label={t.track.more(track.title)}
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[popup-open]:bg-muted data-[popup-open]:text-foreground [&_svg]:size-4",
              className
            )}
          >
            <Ellipsis />
          </Menu.Trigger>
        )}
        <Menu.Portal>
          <Menu.Positioner
            side={trigger ? "top" : "bottom"}
            align="end"
            sideOffset={trigger ? 8 : 4}
            collisionPadding={8}
            className={layer}
          >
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

                  <AddToPlaylistMenu
                    layer={layer}
                    playlists={playlists}
                    disabled={!canSave}
                    onCreate={() => {
                      afterClose.current = "create"
                    }}
                    onAdd={(playlist) =>
                      music &&
                      void run(
                        () => addToPlaylist(music, playlist.id, [track]),
                        t.track.addedToPlaylist(playlist.name)
                      )
                    }
                  />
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
              {copyLink && (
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

function AddToPlaylistMenu({
  layer,
  playlists,
  disabled,
  onCreate,
  onAdd,
}: {
  layer: string
  playlists: Playlist[] | null
  disabled: boolean
  onCreate: () => void
  onAdd: (playlist: Playlist) => void
}) {
  const t = useT().track
  return (
    <Menu.SubmenuRoot>
      <Menu.SubmenuTrigger className={menuItemClass} disabled={disabled}>
        <ListPlus />
        {t.addToPlaylist}
        <ChevronRight className="ml-auto" />
      </Menu.SubmenuTrigger>
      <Menu.Portal>
        <Menu.Positioner side="right" align="start" sideOffset={-4} collisionPadding={8} className={layer}>
          <Menu.Popup className={menuPopupClass}>
            <Menu.Item className={menuItemClass} onClick={onCreate}>
              <Plus />
              {t.newPlaylist}
            </Menu.Item>
            {playlists === null ? (
              <div className="px-2.5 py-2 text-xs text-muted-foreground">{t.loading}</div>
            ) : (
              playlists.length > 0 && (
                <>
                  <Menu.Separator className="mx-2 my-1 h-px bg-border" />
                  {playlists.map((playlist) => (
                    <Menu.Item key={playlist.id} className={menuItemClass} onClick={() => onAdd(playlist)}>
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
  )
}
