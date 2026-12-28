import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { type ApiState, type LoadResult, visibleState } from "./api-state"

const wanted = { key: "library-playlists", attempt: 0, version: 1, account: "a" }
const done = (data: string[], over: Partial<LoadResult<string[]>> = {}): LoadResult<string[]> => ({
  ...wanted,
  state: { status: "done", data },
  ...over,
})
const failed: ApiState<string[]> = { status: "error", retry: () => {} }

describe("visibleState", () => {
  it("shows a list another part of the page loaded while this one was hidden", () => {
    const old = done(["Mix"], { version: 0 })
    assert.deepEqual(visibleState(["Mix", "New"], old, wanted), { status: "done", data: ["Mix", "New"] })
  })

  it("keeps the previous list while the changed library loads", () => {
    assert.deepEqual(visibleState(undefined, done(["Mix"], { version: 0 }), wanted), { status: "done", data: ["Mix"] })
  })

  it("never shows another account's list", () => {
    assert.deepEqual(visibleState(undefined, done(["Mix"], { account: "b" }), wanted), { status: "loading" })
  })

  it("shows an error only for the load it belongs to", () => {
    assert.equal(visibleState(undefined, done([], { state: failed }), wanted), failed)
    assert.deepEqual(visibleState(undefined, done([], { state: failed, version: 0 }), wanted), { status: "loading" })
    assert.deepEqual(visibleState(undefined, done([], { state: failed }), { ...wanted, attempt: 1 }), {
      status: "loading",
    })
  })

  it("starts over for another list", () => {
    assert.deepEqual(visibleState(undefined, done(["Mix"]), { ...wanted, key: "library-songs" }), { status: "loading" })
  })
})
