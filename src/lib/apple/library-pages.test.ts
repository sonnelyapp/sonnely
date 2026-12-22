import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"

import { editPlaylistTracks, getEditablePlaylists } from "./library"
import type { MusicKitInstance } from "./musickit-client"

type Page = { data: { id: string; type: string; attributes: { name: string; artistName: string; canEdit?: boolean } }[]; next?: string }

function song(id: string) {
  return { id, type: "library-songs", attributes: { name: id, artistName: "Artist" } }
}

function songs(prefix: string, count: number) {
  return Array.from({ length: count }, (_, i) => song(`${prefix}${i}`))
}

function fakeMusic(pages: Map<number, Page>, offsets: number[]) {
  return {
    musicUserToken: "fake-user-token-for-playlist-test",
    isAuthorized: true,
    api: {
      music: async (_path: string, query?: Record<string, string | number>) => {
        const offset = Number(query?.offset ?? 0)
        offsets.push(offset)
        const page = pages.get(offset)
        if (!page) throw new Error(`unexpected offset ${offset}`)
        return { data: page }
      },
    },
  } as unknown as MusicKitInstance
}

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

function capturePuts() {
  const bodies: { data: { id: string }[] }[] = []
  globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
    if (init?.method === "PUT" && typeof init.body === "string") bodies.push(JSON.parse(init.body))
    return new Response(null, { status: 204 })
  }) as typeof fetch
  return bodies
}

describe("editPlaylistTracks pagination", () => {
  it("keeps tracks after a short page that still has a next page", async () => {
    const first = songs("i.a", 100)
    const second = songs("i.b", 40)
    const third = songs("i.c", 60)
    const offsets: number[] = []
    const music = fakeMusic(
      new Map([
        [0, { data: first, next: "/next" }],
        [100, { data: second, next: "/next" }],
        [140, { data: third }],
      ]),
      offsets
    )
    const puts = capturePuts()
    const shown = [...first, ...second, ...third].map((item) => item.id)

    await editPlaylistTracks(music, "p.test", shown, shown.map((_, i) => i).slice(1))

    assert.deepEqual(offsets, [0, 100, 140])
    assert.equal(puts.length, 1)
    assert.deepEqual(
      puts[0].data.map((item) => item.id),
      shown.slice(1)
    )
  })

  it("does not write when a page with a next page is empty", async () => {
    const first = songs("i.a", 100)
    const offsets: number[] = []
    const music = fakeMusic(
      new Map([
        [0, { data: first, next: "/next" }],
        [100, { data: [], next: "/next" }],
      ]),
      offsets
    )
    const puts = capturePuts()

    await assert.rejects(editPlaylistTracks(music, "p.test", first.map((item) => item.id), []))
    assert.equal(puts.length, 0)
  })

  it("accepts exactly 100 tracks when there is no next page", async () => {
    const only = songs("i.a", 100)
    const offsets: number[] = []
    const music = fakeMusic(new Map([[0, { data: only }]]), offsets)
    const puts = capturePuts()
    const shown = only.map((item) => item.id)

    await editPlaylistTracks(music, "p.test", shown, shown.map((_, i) => i).slice(1))

    assert.deepEqual(offsets, [0])
    assert.equal(puts.length, 1)
    assert.deepEqual(
      puts[0].data.map((item) => item.id),
      shown.slice(1)
    )
  })
})

describe("getEditablePlaylists pagination", () => {
  it("continues after a short page that still has a next page", async () => {
    const playlist = (id: string) => ({
      id,
      type: "library-playlists",
      attributes: { name: id, artistName: "", canEdit: true },
    })
    const offsets: number[] = []
    const music = fakeMusic(
      new Map<number, Page>([
        [0, { data: Array.from({ length: 40 }, (_, i) => playlist(`p.a${i}`)), next: "/next" }],
        [40, { data: [playlist("p.last")] }],
      ]),
      offsets
    )

    const result = await getEditablePlaylists(music)

    assert.deepEqual(offsets, [0, 40])
    assert.equal(result.length, 41)
    assert.equal(result.at(-1)?.id, "p.last")
  })
})
