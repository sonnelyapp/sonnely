import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { collectionAppleMusicUrl, trackAppleMusicUrl } from "./share-link"

describe("trackAppleMusicUrl", () => {
  it("prefers the url Apple gave", () => {
    const url = "https://music.apple.com/kr/album/example/123?i=456"
    assert.equal(trackAppleMusicUrl({ id: "456", appleMusicUrl: url }), url)
  })

  it("ignores a url that is not on music.apple.com", () => {
    assert.equal(
      trackAppleMusicUrl({ id: "456", appleMusicUrl: "https://example.com/song/456" }),
      "https://music.apple.com/kr/song/456"
    )
  })

  it("builds a song url from the catalog id of a library track", () => {
    assert.equal(
      trackAppleMusicUrl({
        id: "456",
        libraryId: "i.abc",
        playParams: { id: "i.abc", kind: "song", isLibrary: true, catalogId: "456" },
      }),
      "https://music.apple.com/kr/song/456"
    )
  })

  it("has no url for a library-only track", () => {
    assert.equal(trackAppleMusicUrl({ id: "i.abc", libraryId: "i.abc" }), undefined)
  })
})

describe("collectionAppleMusicUrl", () => {
  it("builds album and playlist urls from catalog ids", () => {
    assert.equal(collectionAppleMusicUrl("albums", "123"), "https://music.apple.com/kr/album/123")
    assert.equal(
      collectionAppleMusicUrl("playlists", "pl.u-abc123"),
      "https://music.apple.com/kr/playlist/pl.u-abc123"
    )
  })

  it("has no url for library ids or a missing catalog id", () => {
    assert.equal(collectionAppleMusicUrl("albums", "l.abc"), undefined)
    assert.equal(collectionAppleMusicUrl("playlists", "p.abc"), undefined)
    assert.equal(collectionAppleMusicUrl("albums", undefined), undefined)
  })
})
