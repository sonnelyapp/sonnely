import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { clientIp } from "./client-ip"

describe("clientIp", () => {
  it("prefers x-vercel-forwarded-for over spoofable x-forwarded-for", () => {
    const request = new Request("https://app.sonnely.app/api", {
      headers: {
        "x-forwarded-for": "1.2.3.4",
        "x-vercel-forwarded-for": "9.9.9.9",
      },
    })
    assert.equal(clientIp(request), "9.9.9.9")
  })

  it("uses x-real-ip when vercel header is missing", () => {
    const request = new Request("https://app.sonnely.app/api", {
      headers: {
        "x-forwarded-for": "1.2.3.4",
        "x-real-ip": "8.8.8.8",
      },
    })
    assert.equal(clientIp(request), "8.8.8.8")
  })

  it("ignores client-supplied x-forwarded-for alone", () => {
    const request = new Request("https://app.sonnely.app/api", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.5.5.5" },
    })
    assert.equal(clientIp(request), "unknown")
  })
})
