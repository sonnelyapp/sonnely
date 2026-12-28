import assert from "node:assert/strict"
import { describe, it } from "node:test"

import type { MusicKitInstance } from "@/lib/apple/musickit-client"
import type { AmAlbum, AmArtist, AmSong } from "@/lib/apple/types"

import { buildRecap, groupByReleaseYear, loadRecap } from "./recap"

const song = (id: string, releaseDate?: string, artistIds: string[] = []): AmSong => ({
  id,
  type: "songs",
  attributes: { name: `Song ${id}`, artistName: "Someone", releaseDate },
  relationships: { artists: { data: artistIds.map((a) => ({ id: a })) } },
})
const artist = (id: string): AmArtist => ({ id, type: "artists", attributes: { name: `Artist ${id}` } })
const album = (id: string): AmAlbum => ({ id, type: "albums", attributes: { name: `Album ${id}`, artistName: "X" } })

describe("buildRecap", () => {
  it("counts songs per artist by id, recent songs and the oldest one", () => {
    const recap = buildRecap(
      2026,
      [song("1", "2026-02-01", ["a", "b"]), song("2", "2005-10-26", ["b"]), song("3", "2025-12-31"), song("4")],
      [artist("b"), artist("c")],
      [album("z")]
    )
    assert.ok(recap)
    assert.deepEqual(recap.artists.map((a) => a.songCount), [2, 0])
    assert.equal(recap.recentCount, 2)
    assert.equal(recap.oldest?.id, "2")
    assert.equal(recap.albums[0].title, "Album z")
  })

  it("is null without songs", () => {
    assert.equal(buildRecap(2026, [], [artist("a")], []), null)
  })
})

describe("groupByReleaseYear", () => {
  const tracks = (dates: (string | undefined)[]) =>
    buildRecap(2026, dates.map((d, i) => song(String(i), d)), [], [])?.songs ?? []

  it("keeps empty years between the oldest song and the recap year", () => {
    const years = groupByReleaseYear(tracks(["2024-01-01", "2022", undefined]), 2026)
    assert.deepEqual(years.map((y) => [y.year, y.songs]), [[2022, [1]], [2023, []], [2024, [0]], [2025, []], [2026, []]])
    assert.equal(years[0].andEarlier, false)
  })

  it("folds very old songs into the first column", () => {
    const years = groupByReleaseYear(tracks(["1969-09-26", "2026-01-01"]), 2026)
    assert.equal(years.length, 22)
    assert.deepEqual([years[0].year, years[0].songs, years[0].andEarlier], [2005, [0], true])
  })

  it("is empty when no song has a date", () => {
    assert.deepEqual(groupByReleaseYear(tracks([undefined]), 2026), [])
  })
})

describe("loadRecap", () => {
  const fake = (answer: (path: string) => unknown) =>
    ({ api: { music: async (path: string) => ({ data: answer(path) }) } }) as unknown as MusicKitInstance

  it("keeps Apple's ranking when the catalog answers in another order", async () => {
    const recap = await loadRecap(
      fake((path) =>
        path.includes("music-summaries")
          ? {
              data: [
                {
                  id: "year-2026",
                  attributes: { year: 2026, period: "year" },
                  views: { "top-songs": { data: ["2", "9", "1"].map((id) => ({ relationships: { song: { data: [{ id }] } } })) } },
                },
              ],
            }
          : { data: [song("1"), song("2")] }
      )
    )
    assert.deepEqual(recap?.songs.map((s) => s.id), ["2", "1"])
    assert.deepEqual(recap?.artists, [])
  })

  it("is null when Apple has no summary", async () => {
    assert.equal(await loadRecap(fake(() => ({ data: [] }))), null)
    const missing = fake(() => {
      throw Object.assign(new Error("404"), { name: "NOT_FOUND" })
    })
    assert.equal(await loadRecap(missing), null)
  })
})
