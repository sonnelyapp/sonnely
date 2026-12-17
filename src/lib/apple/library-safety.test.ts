import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { shouldRejectIncompleteTrackList } from "./library"
import { shouldRetryDelete } from "./me-client"

describe("shouldRejectIncompleteTrackList", () => {
  it("rejects a capped list when Apple reports another page", () => {
    assert.equal(shouldRejectIncompleteTrackList(10_000, true), true)
    assert.equal(shouldRejectIncompleteTrackList(10_100, true), true)
  })

  it("accepts complete lists and lists below the cap", () => {
    assert.equal(shouldRejectIncompleteTrackList(10_000, false), false)
    assert.equal(shouldRejectIncompleteTrackList(9_900, true), false)
  })
})

describe("shouldRetryDelete", () => {
  it("retries rate limits up to three times", () => {
    assert.equal(shouldRetryDelete(429, 0), true)
    assert.equal(shouldRetryDelete(429, 1), true)
    assert.equal(shouldRetryDelete(429, 2), true)
    assert.equal(shouldRetryDelete(429, 3), false)
  })

  it("does not retry other statuses", () => {
    assert.equal(shouldRetryDelete(404, 0), false)
    assert.equal(shouldRetryDelete(500, 0), false)
  })
})
