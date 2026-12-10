import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"

import { hasDesktopSession, isAllowedApiOrigin, isAllowedAppRequest } from "./request-guard"

const prev = {
  VERCEL_ENV: process.env.VERCEL_ENV,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
}

afterEach(() => {
  restore("VERCEL_ENV", prev.VERCEL_ENV)
  restore("NEXT_PUBLIC_SITE_URL", prev.NEXT_PUBLIC_SITE_URL)
})

describe("isAllowedApiOrigin", () => {
  it("allows the player host and local dev", () => {
    assert.equal(isAllowedApiOrigin("https://app.sonnely.app"), true)
    assert.equal(isAllowedApiOrigin("http://localhost:3000"), true)
    assert.equal(isAllowedApiOrigin("http://127.0.0.1:3000"), true)
  })

  it("rejects the landing site", () => {
    assert.equal(isAllowedApiOrigin("https://sonnely.app"), false)
    assert.equal(isAllowedApiOrigin("https://www.sonnely.app"), false)
  })

  it("rejects unrelated origins", () => {
    assert.equal(isAllowedApiOrigin("https://evil.example"), false)
    assert.equal(isAllowedApiOrigin("not-a-url"), false)
  })
})

describe("isAllowedAppRequest", () => {
  it("accepts an allowed Origin", () => {
    const req = new Request("https://app.sonnely.app/api/apple-music/token", {
      headers: { Origin: "https://app.sonnely.app" },
    })
    assert.equal(isAllowedAppRequest(req), true)
  })

  it("rejects landing Origin", () => {
    const req = new Request("https://app.sonnely.app/api/apple-music/token", {
      headers: { Origin: "https://sonnely.app" },
    })
    assert.equal(isAllowedAppRequest(req), false)
  })

  it("rejects anonymous requests without Origin outside development", () => {
    process.env.VERCEL_ENV = "production"
    const req = new Request("https://app.sonnely.app/api/apple-music/token")
    assert.equal(isAllowedAppRequest(req), false)
  })
})

describe("hasDesktopSession", () => {
  it("skips the cookie check outside production", () => {
    process.env.VERCEL_ENV = "preview"
    const req = new Request("https://example.vercel.app/api/x")
    assert.equal(hasDesktopSession(req), true)
  })

  it("requires sonnely-desktop=1 in production", () => {
    process.env.VERCEL_ENV = "production"
    const denied = new Request("https://app.sonnely.app/api/x")
    assert.equal(hasDesktopSession(denied), false)

    const allowed = new Request("https://app.sonnely.app/api/x", {
      headers: { Cookie: "other=1; sonnely-desktop=1; x=y" },
    })
    assert.equal(hasDesktopSession(allowed), true)
  })
})

function restore(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
}
