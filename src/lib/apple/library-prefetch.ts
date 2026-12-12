import { songsToTracks, toCollections } from "./convert"
import { fetchMeJson } from "./me-client"
import {
  LIBRARY_ADDED_KEY,
  LIBRARY_PLAYLISTS_KEY,
  LIBRARY_RECENT_KEY,
  LIBRARY_SONGS_KEY,
  isMeCacheFresh,
  shareMeProgressiveLoad,
} from "./me-cache"
import type { MusicKitInstance } from "./musickit-client"
import type { AmAlbum, AmList, AmPlaylist, AmSong, AmStation } from "./types"
import type { Collection, Track } from "@/lib/types"

/**
 * 연결 직후 보관함 첫 페이지들을 미리 받아 둬요.
 * /library에 들어가면 캐시로 바로 뜨게 하려고요.
 */
async function warmFirstPage<TItem, TOut>(
  music: MusicKitInstance,
  key: string,
  version: number,
  path: string,
  map: (items: TItem[]) => TOut,
  query?: Record<string, string | number>,
  limit = 25
) {
  if (isMeCacheFresh(key, version)) return

  await shareMeProgressiveLoad<TOut>(
    key,
    version,
    async (push) => {
      const data = await fetchMeJson<AmList<TItem>>(music, path, { ...query, limit, offset: 0 })
      push(map(data.data))
    },
    () => {
      // 캐시·inflight만 채우고, 화면 구독은 나중에 붙어요
    },
    { completeOnFinish: false }
  )
}

export function prefetchLibraryWarm(music: MusicKitInstance, version: number) {
  const run = () => {
    void warmFirstPage<AmSong, Track[]>(music, LIBRARY_SONGS_KEY, version, "/v1/me/library/songs", songsToTracks)
    void warmFirstPage<AmPlaylist, Collection[]>(
      music,
      LIBRARY_PLAYLISTS_KEY,
      version,
      "/v1/me/library/playlists",
      (items) => toCollections(items, "내 플레이리스트")
    )
    void warmFirstPage<AmSong, Track[]>(
      music,
      LIBRARY_RECENT_KEY,
      version,
      "/v1/me/recent/played/tracks",
      songsToTracks,
      // 보관함 최근 들은 곡과 같은 모양으로 받아요. catalog가 있어야 앨범·재생 아이디가 맞아요
      { types: "songs,library-songs", include: "catalog" },
      30
    )
    void warmFirstPage<AmAlbum | AmPlaylist | AmStation, Collection[]>(
      music,
      LIBRARY_ADDED_KEY,
      version,
      "/v1/me/library/recently-added",
      (items) =>
        toCollections(items.filter((item): item is AmAlbum | AmPlaylist => item.type !== "stations"))
    )
  }

  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    window.requestIdleCallback(() => run(), { timeout: 2500 })
  } else {
    globalThis.setTimeout(run, 400)
  }
}
