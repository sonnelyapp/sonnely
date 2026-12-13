import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  MAX_REFRESH_MARGIN_MS,
  MIN_REFRESH_DELAY_MS,
  isRefreshDue,
  refreshTimeFor,
} from "./developer-token"

const HOUR = 60 * 60

describe("refreshTimeFor", () => {
  it("refreshes a 6 hour token 20 minutes before it expires", () => {
    const at = refreshTimeFor(1_000, 6 * HOUR)
    assert.equal(at, 1_000 + 6 * HOUR * 1000 - MAX_REFRESH_MARGIN_MS)
  })

  it("refreshes a token the server reused (31 min left) before it expires", () => {
    const left = 31 * 60
    const at = refreshTimeFor(0, left)
    assert.ok(at < left * 1000)
    // 서버가 새 토큰을 만드는 30분 남은 시점 뒤라서, 다시 받으면 새 토큰이 와요
    assert.ok(at > 1 * 60 * 1000)
  })

  it("keeps a quarter of a short lifetime as margin", () => {
    assert.equal(refreshTimeFor(0, 180), 135_000)
  })

  it("never schedules sooner than the minimum delay", () => {
    assert.equal(refreshTimeFor(500, 5), 500 + MIN_REFRESH_DELAY_MS)
  })

  it("falls back to 30 minutes when the lifetime is missing or broken", () => {
    const fallback = refreshTimeFor(0, 30 * 60)
    assert.equal(refreshTimeFor(0, undefined), fallback)
    assert.equal(refreshTimeFor(0, Number.NaN), fallback)
    assert.equal(refreshTimeFor(0, -1), fallback)
  })
})

describe("isRefreshDue", () => {
  it("is due once the refresh time has passed (e.g. after sleep)", () => {
    assert.equal(isRefreshDue(1_000, 999), false)
    assert.equal(isRefreshDue(1_000, 1_000), true)
    assert.equal(isRefreshDue(1_000, 9_000_000), true)
  })
})
