import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { toAddedItems } from "./convert"
import type { AmAlbum, AmPlaylist, AmStation } from "./types"

const album: AmAlbum = {
  id: "l.album1",
  type: "library-albums",
  attributes: {
    name: "Album One",
    artistName: "Artist One",
    artwork: { url: "https://example.com/album/{w}x{h}{c}.{f}" },
  },
}

const playlist: AmPlaylist = {
  id: "p.playlist1",
  type: "library-playlists",
  attributes: { name: "My Playlist" },
}

const station: AmStation = {
  id: "ra.123",
  type: "stations",
  attributes: {
    name: "Chill Station",
    artwork: { url: "https://example.com/station/{w}x{h}{c}.{f}" },
    isLive: false,
    editorialNotes: { tagline: "Relaxing picks" },
  },
}

describe("toAddedItems", () => {
  it("keeps stations mixed with albums and playlists in Apple's order", () => {
    const items = toAddedItems([station, album, playlist])
    assert.deepEqual(
      items.map((entry) => [entry.kind, entry.id]),
      [
        ["station", "ra.123"],
        ["collection", "l.album1"],
        ["collection", "p.playlist1"],
      ]
    )
  })

  it("carries station artwork and tagline so the card can render and play", () => {
    const [entry] = toAddedItems([station])
    assert.equal(entry.kind, "station")
    if (entry.kind !== "station") return
    assert.equal(entry.station.name, "Chill Station")
    assert.equal(entry.station.coverUrl, "https://example.com/station/400x400bb.jpg")
    assert.equal(entry.station.tagline, "Relaxing picks")
    assert.equal(entry.station.isLive, false)
  })

  it("drops entries without attributes and handles undefined", () => {
    assert.deepEqual(toAddedItems([{ id: "ra.empty", type: "stations" }, album]).length, 1)
    assert.deepEqual(toAddedItems(undefined), [])
  })
})
