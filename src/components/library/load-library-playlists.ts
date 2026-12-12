"use client"

import { loadMePages } from "@/components/apple/use-apple-api"
import { appendById } from "@/lib/append-by-id"
import { toCollections } from "@/lib/apple/convert"
import type { MusicKitInstance } from "@/lib/apple/musickit-client"
import type { AmPlaylist } from "@/lib/apple/types"
import type { Collection } from "@/lib/types"

/** 보관함 탭·왼쪽 메뉴가 같은 플레이리스트 목록을 받아요 */
export function loadLibraryPlaylists(music: MusicKitInstance, push: (data: Collection[]) => void) {
  return loadMePages<AmPlaylist, Collection[]>(music, push, {
    path: "/v1/me/library/playlists",
    firstPageSize: 25,
    pageSize: 100,
    maxItems: 500,
    map: (items) => toCollections(items, "내 플레이리스트"),
    merge: appendById,
    empty: [],
  })
}
