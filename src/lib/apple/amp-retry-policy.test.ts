import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { isWithinCooldown, shouldRetryWithWebPlayerToken } from "./amp-retry-policy"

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

describe("isWithinCooldown", () => {
  it("blocks attempts before the cooldown expires", () => {
    assert.equal(isWithinCooldown(1_000, 500, 600), true)
    assert.equal(isWithinCooldown(1_100, 500, 600), false)
  })

  it("allows attempts when there is no prior attempt", () => {
    assert.equal(isWithinCooldown(1_000, null, 600), false)
  })
})
