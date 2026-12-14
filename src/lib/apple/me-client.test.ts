import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { GUARD_HEADER } from "./guard-header"
import { MeApiError, PROXY_FORBIDDEN, meErrorName } from "./me-client"
import { isAppleAuthError, isTransientAppleError } from "./music-request"

describe("meErrorName", () => {
  it("names Apple statuses like MusicKit errors", () => {
    assert.equal(meErrorName(401), "UNAUTHORIZED_ERROR")
    assert.equal(meErrorName(403), "ACCESS_DENIED")
    assert.equal(meErrorName(404), "NOT_FOUND")
    assert.equal(meErrorName(502), "SERVER_ERROR")
    assert.equal(meErrorName(429), "REQUEST_ERROR")
  })

  it("names a 403 from our own guard differently", () => {
    assert.equal(meErrorName(403, true), PROXY_FORBIDDEN)
    // 표시는 403 에만 뜻이 있어요
    assert.equal(meErrorName(401, true), "UNAUTHORIZED_ERROR")
  })
})

describe("MeApiError.fromResponse", () => {
  it("treats a 403 from our guard as not an Apple sign-in error", () => {
    const res = new Response("{}", { status: 403, headers: { [GUARD_HEADER]: "1" } })
    const error = MeApiError.fromResponse(res)
    assert.equal(error.name, PROXY_FORBIDDEN)
    assert.equal(error.guarded, true)
    // 메시지가 "403" 이어도 auth 로 치지 않아요
    assert.equal(error.message, "403")
    assert.equal(isAppleAuthError(error), false)
    assert.equal(isTransientAppleError(error), false)
  })

  it("still treats Apple's own 401/403 as sign-in errors", () => {
    const denied = MeApiError.fromResponse(new Response("{}", { status: 403 }), "Forbidden")
    assert.equal(denied.name, "ACCESS_DENIED")
    assert.equal(denied.guarded, false)
    assert.equal(isAppleAuthError(denied), true)
    assert.equal(isAppleAuthError(MeApiError.fromResponse(new Response("{}", { status: 401 }))), true)
  })
})
