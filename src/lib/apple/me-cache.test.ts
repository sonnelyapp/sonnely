import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  clearMeCache,
  meCacheUserFingerprint,
  readMeCache,
  setMeCacheUser,
  shareMeProgressiveLoad,
} from "./me-cache"

describe("meCacheUserFingerprint", () => {
  it("is stable for the same token", () => {
    assert.equal(meCacheUserFingerprint("token-aaa"), meCacheUserFingerprint("token-aaa"))
  })

  it("differs across tokens", () => {
    assert.notEqual(meCacheUserFingerprint("token-aaa"), meCacheUserFingerprint("token-bbb"))
  })
})

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe("shareMeProgressiveLoad after invalidation", () => {
  it("does not cache a load that finishes after the account changes", async () => {
    setMeCacheUser("account-a-token-for-test")
    const gate = deferred()
    const seen: string[][] = []
    const load = shareMeProgressiveLoad<string[]>(
      "library-songs",
      0,
      async (push) => {
        await gate.promise
        push(["song-from-account-a"])
      },
      (data) => seen.push(data)
    )

    setMeCacheUser("account-b-token-for-test")
    gate.resolve()
    await load

    assert.equal(readMeCache("library-songs", 0), undefined)
    assert.deepEqual(seen, [])
    setMeCacheUser(null)
  })

  it("does not cache a load that finishes after the library changes", async () => {
    setMeCacheUser("account-c-token-for-test")
    const gate = deferred()
    const load = shareMeProgressiveLoad<string[]>(
      "library-playlists",
      1,
      async (push) => {
        await gate.promise
        push(["old-playlist"])
      },
      () => undefined
    )

    clearMeCache()
    gate.resolve()
    await load

    assert.equal(readMeCache("library-playlists", 2), undefined)
    assert.equal(readMeCache("library-playlists", 1), undefined)
    setMeCacheUser(null)
  })

  it("still caches a load that finishes without invalidation", async () => {
    setMeCacheUser("account-d-token-for-test")
    await shareMeProgressiveLoad<string[]>(
      "library-songs",
      0,
      async (push) => {
        push(["current-song"])
      },
      () => undefined
    )
    assert.deepEqual(readMeCache("library-songs", 0), ["current-song"])
    setMeCacheUser(null)
  })
})
