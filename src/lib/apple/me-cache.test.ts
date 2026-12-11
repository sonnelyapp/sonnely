import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { meCacheUserFingerprint } from "./me-cache"

describe("meCacheUserFingerprint", () => {
  it("is stable for the same token", () => {
    assert.equal(meCacheUserFingerprint("token-aaa"), meCacheUserFingerprint("token-aaa"))
  })

  it("differs across tokens", () => {
    assert.notEqual(meCacheUserFingerprint("token-aaa"), meCacheUserFingerprint("token-bbb"))
  })
})
