import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  createSharedRefresh,
  isWithinCooldown,
  shouldRetryWithWebPlayerToken,
  usableCachedWebPlayerToken,
} from "./amp-retry-policy"

describe("shouldRetryWithWebPlayerToken", () => {
  it("retries 401 and 403 responses when the token changed", () => {
    assert.equal(shouldRetryWithWebPlayerToken(401, "old", "new"), true)
    assert.equal(shouldRetryWithWebPlayerToken(403, "old", "new"), true)
  })

  it("does not retry other statuses or an unchanged token", () => {
    assert.equal(shouldRetryWithWebPlayerToken(401, "same", "same"), false)
    assert.equal(shouldRetryWithWebPlayerToken(403, "same", "same"), false)
    assert.equal(shouldRetryWithWebPlayerToken(500, "old", "new"), false)
  })
})

describe("usableCachedWebPlayerToken", () => {
  it("reuses a cached token that is inside the refresh margin but not expired", () => {
    assert.equal(usableCachedWebPlayerToken({ token: "cached", expiresAt: 2_000 }, 1_000), "cached")
  })

  it("does not reuse a missing or expired token", () => {
    assert.equal(usableCachedWebPlayerToken(null, 1_000), null)
    assert.equal(usableCachedWebPlayerToken({ token: "old", expiresAt: 1_000 }, 1_000), null)
    assert.equal(usableCachedWebPlayerToken({ token: "old", expiresAt: 500 }, 1_000), null)
  })
})

describe("createSharedRefresh", () => {
  it("gives concurrent callers the cached token when the shared refresh fails", async () => {
    const shared = createSharedRefresh()
    let calls = 0
    let fail!: (error: Error) => void
    const refresh = () => {
      calls++
      return new Promise<string>((_, reject) => {
        fail = reject
      })
    }
    const fallback = () => "cached"

    const requests = [
      shared.run(refresh, fallback),
      shared.run(refresh, fallback),
      shared.run(refresh, fallback),
    ]
    assert.equal(shared.active, true)
    fail(new Error("scrape failed"))

    assert.deepEqual(await Promise.all(requests), ["cached", "cached", "cached"])
    assert.equal(calls, 1)
    assert.equal(shared.active, false)
  })

  it("rejects concurrent callers when the refresh fails and no cached token is usable", async () => {
    const shared = createSharedRefresh()
    let fail!: (error: Error) => void
    const refresh = () =>
      new Promise<string>((_, reject) => {
        fail = reject
      })

    const requests = [shared.run(refresh, () => null), shared.run(refresh, () => null)]
    fail(new Error("scrape failed"))

    const results = await Promise.allSettled(requests)
    assert.deepEqual(
      results.map((result) => result.status),
      ["rejected", "rejected"]
    )
  })

  it("starts a new refresh after the previous one settles", async () => {
    const shared = createSharedRefresh()
    assert.equal(await shared.run(async () => "first", () => null), "first")
    assert.equal(await shared.run(async () => "second", () => null), "second")
  })
})

describe("isWithinCooldown", () => {
  it("blocks attempts before the cooldown expires", () => {
    assert.equal(isWithinCooldown(1_000, 500, 600), true)
    assert.equal(isWithinCooldown(1_100, 500, 600), false)
  })

  it("allows attempts when there is no prior attempt", () => {
    assert.equal(isWithinCooldown(1_000, null, 600), false)
  })
})
