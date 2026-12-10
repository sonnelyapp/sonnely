import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  assertMePath,
  isDeletableMePath,
  isEditableMePath,
  isPlaylistTracksMePath,
  isReadableMePath,
  isValidMusicUserToken,
  playlistEditBody,
  playlistTracksBody,
} from "./me-path"

describe("assertMePath", () => {
  it("builds a /v1/me path", () => {
    assert.equal(assertMePath(["library", "songs"]), "/v1/me/library/songs")
  })

  it("rejects traversal", () => {
    assert.throws(() => assertMePath(["library", "..", "songs"]))
    assert.throws(() => assertMePath(["library", "songs\\x"]))
    assert.throws(() => assertMePath([]))
  })
})

describe("readable / writable allowlists", () => {
  it("allows known library reads", () => {
    assert.equal(isReadableMePath("/v1/me/library/songs"), true)
    assert.equal(isReadableMePath("/v1/me/library/playlists/p.abc/tracks"), true)
    assert.equal(isReadableMePath("/v1/me/recent/played/tracks"), true)
  })

  it("rejects unknown reads", () => {
    assert.equal(isReadableMePath("/v1/me/library/songs/../../../etc"), false)
    assert.equal(isReadableMePath("/v1/me/storefront"), false)
  })

  it("limits deletes and edits", () => {
    assert.equal(isDeletableMePath("/v1/me/library/songs/i.1"), true)
    assert.equal(isDeletableMePath("/v1/me/library/songs"), false)
    assert.equal(isEditableMePath("/v1/me/library/playlists/p.1"), true)
    assert.equal(isPlaylistTracksMePath("/v1/me/library/playlists/p.1/tracks"), true)
  })
})

describe("token and body validators", () => {
  it("validates Music-User-Token shape", () => {
    assert.equal(isValidMusicUserToken("a".repeat(20)), true)
    assert.equal(isValidMusicUserToken("short"), false)
    assert.equal(isValidMusicUserToken(`abc;${"x".repeat(20)}`), false)
    assert.equal(isValidMusicUserToken(`abc ${"x".repeat(20)}`), false)
  })

  it("sanitizes playlist edit bodies", () => {
    assert.deepEqual(playlistEditBody({ attributes: { name: "  Hi  ", description: "d" } }), {
      attributes: { name: "Hi", description: "d" },
    })
    assert.equal(playlistEditBody({ attributes: { name: "", description: "" } }), null)
    assert.equal(playlistEditBody({ evil: true }), null)
  })

  it("sanitizes playlist track bodies", () => {
    assert.deepEqual(
      playlistTracksBody({ data: [{ id: "i.1", type: "library-songs" }] }),
      { data: [{ id: "i.1", type: "library-songs" }] }
    )
    assert.equal(playlistTracksBody({ data: [{ id: "i.1", type: "nope" }] }), null)
    assert.deepEqual(playlistTracksBody({ data: [] }), { data: [] })
  })
})
