import assert from "node:assert/strict"
import { afterEach, beforeEach, mock, test } from "node:test"

import {
  beginPlayback,
  classifyPlaybackRequest,
  installPlaybackFetch,
  resetPlaybackFetchForTests,
  takeExpiredAsset,
} from "./playback-fetch"

const AUDIO_URL = "https://aod.itunes.apple.com/itunes-assets/Music/song.mp4"
const MANIFEST_URL = "https://aod.itunes.apple.com/itunes-assets/Music/song.m3u8?token=1"
const RANGE = "bytes=0-3"
const BYTES = new Uint8Array([1, 2, 3, 4])

type FetchMock = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

let nativeFetch: typeof fetch
let onlineTarget: EventTarget
let online = true

function audioInit(extra?: RequestInit): RequestInit {
  return { headers: { Range: RANGE }, ...extra }
}

function partial(bytes = BYTES, status = 206): Response {
  return new Response(bytes, {
    status,
    headers: {
      "Content-Type": "audio/mp4",
      "Content-Range": "bytes 0-3/4",
    },
  })
}

function installMock(impl: FetchMock) {
  globalThis.fetch = impl as typeof fetch
  installPlaybackFetch()
}

async function flush() {
  for (let i = 0; i < 8; i++) await Promise.resolve()
}

async function tick(ms: number) {
  mock.timers.tick(ms)
  await flush()
  await flush()
}

beforeEach(() => {
  resetPlaybackFetchForTests()
  nativeFetch = globalThis.fetch
  online = true
  onlineTarget = new EventTarget()
  Object.defineProperty(globalThis, "window", { configurable: true, value: onlineTarget })
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online })
  mock.timers.reset()
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 })
})

afterEach(() => {
  resetPlaybackFetchForTests()
  globalThis.fetch = nativeFetch
  mock.timers.reset()
})

const INFO_URL = "https://play.itunes.apple.com/WebObjects/MZPlay.woa/wa/webPlayback"
const CERT_URL = "https://play.itunes.apple.com/WebObjects/MZPlay.woa/wa/widevineCert"
const CERT_BYTES = new Uint8Array([9, 8, 7, 6])

function infoInit(extra?: RequestInit): RequestInit {
  return {
    method: "POST",
    body: "{\"id\":\"song-1\"}",
    headers: {
      Authorization: "Bearer dev-token",
      "X-Apple-Music-User-Token": "user-token",
    },
    ...extra,
  }
}

test("classifies audio, manifest, webPlayback info, and the Widevine certificate", () => {
  assert.equal(classifyPlaybackRequest(AUDIO_URL, audioInit()), "audio")
  assert.equal(classifyPlaybackRequest(MANIFEST_URL), "manifest")
  assert.equal(classifyPlaybackRequest(INFO_URL, { method: "POST" }), "info")
  assert.equal(classifyPlaybackRequest(`${CERT_URL}?t=1`), "certificate")
  assert.equal(classifyPlaybackRequest("https://lrclib.net/api/get"), null)
  assert.equal(
    classifyPlaybackRequest("https://play.itunes.apple.com/WebObjects/MZPlay.woa/wa/acquireWebPlaybackLicense", {
      method: "POST",
    }),
    null
  )
})

test("two failures then success hides the error from the caller", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    if (calls < 3) throw new TypeError("Failed to fetch")
    return partial()
  })

  const pending = fetch(AUDIO_URL, audioInit())
  await flush()
  assert.equal(calls, 1)
  await tick(200)
  assert.equal(calls, 2)
  await tick(500)
  const response = await pending
  assert.equal(calls, 3)
  assert.equal(response.status, 206)
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), BYTES)
})

test("retries a stalled body after 6 seconds", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    if (calls === 1) {
      return new Response(new ReadableStream({ start() {} }), {
        status: 206,
        headers: { "Content-Type": "audio/mp4" },
      })
    }
    return partial()
  })

  const pending = fetch(AUDIO_URL, audioInit())
  await flush()
  assert.equal(calls, 1)
  await tick(6_000)
  await tick(200)
  const response = await pending
  assert.equal(calls, 2)
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), BYTES)
})

test("does not abort a slow body that keeps receiving bytes", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    let sent = 0
    return new Response(
      new ReadableStream({
        pull(controller) {
          return new Promise((resolve) => {
            setTimeout(() => {
              if (sent >= BYTES.byteLength) {
                controller.close()
              } else {
                controller.enqueue(BYTES.subarray(sent, sent + 1))
                sent += 1
              }
              resolve()
            }, 5_000)
          })
        },
      }),
      { status: 206, headers: { "Content-Type": "audio/mp4" } }
    )
  })

  const pending = fetch(AUDIO_URL, audioInit())
  await flush()
  for (let i = 0; i < 5; i++) await tick(5_000)
  const response = await pending
  assert.equal(calls, 1)
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), BYTES)
})

test("retries a short 206 response", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    if (calls === 1) return partial(new Uint8Array([1, 2]))
    return partial()
  })

  const pending = fetch(AUDIO_URL, audioInit())
  await flush()
  await tick(200)
  const response = await pending
  assert.equal(calls, 2)
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), BYTES)
})

test("403 fails immediately and takeExpiredAsset is true only once", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    return new Response("nope", { status: 403 })
  })

  await assert.rejects(() => fetch(AUDIO_URL, audioInit()))
  assert.equal(calls, 1)
  assert.equal(takeExpiredAsset(), true)
  assert.equal(takeExpiredAsset(), false)
})

test("offline waits, then retries immediately on online", async () => {
  online = false
  let calls = 0
  installMock(async () => {
    calls += 1
    return partial()
  })

  const pending = fetch(AUDIO_URL, audioInit())
  await flush()
  assert.equal(calls, 0)
  online = true
  onlineTarget.dispatchEvent(new Event("online"))
  const response = await pending
  assert.equal(calls, 1)
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), BYTES)
})

test("mutating returned bytes does not change the next cached result", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    return partial()
  })

  const first = new Uint8Array(await (await fetch(AUDIO_URL, audioInit())).arrayBuffer())
  first[0] = 99
  const second = new Uint8Array(await (await fetch(AUDIO_URL, audioInit())).arrayBuffer())
  assert.equal(calls, 1)
  assert.deepEqual(second, BYTES)
})

test("concurrent identical requests share one fetch", async () => {
  let calls = 0
  let release: ((value: Response) => void) | undefined
  installMock(() => {
    calls += 1
    return new Promise((resolve) => {
      release = resolve
    })
  })

  const first = fetch(AUDIO_URL, audioInit())
  const second = fetch(AUDIO_URL, audioInit())
  await flush()
  assert.equal(calls, 1)
  release?.(partial())
  const [a, b] = await Promise.all([first, second])
  assert.deepEqual(new Uint8Array(await a.arrayBuffer()), BYTES)
  assert.deepEqual(new Uint8Array(await b.arrayBuffer()), BYTES)
})

test("a previous generation failure does not reject", async () => {
  installMock(async () => {
    throw new TypeError("Failed to fetch")
  })

  beginPlayback()
  const pending = fetch(AUDIO_URL, audioInit())
  beginPlayback()

  let settled: string | null = null
  void pending.then(
    () => {
      settled = "resolved"
    },
    () => {
      settled = "rejected"
    }
  )

  await tick(60_000)
  await flush()
  assert.equal(settled, null)
})

test("unrelated requests pass through unchanged", async () => {
  const seen: string[] = []
  installMock(async (input, init) => {
    seen.push(`${init?.method ?? "GET"} ${String(input)}`)
    return new Response("ok", { status: 418 })
  })

  const lyrics = await fetch("https://lrclib.net/api/get?q=1")
  const cert = await fetch("https://play.itunes.apple.com/WebObjects/MZPlay.woa/wa/widevineCert")
  const license = await fetch("https://play.itunes.apple.com/WebObjects/MZPlay.woa/wa/acquireWebPlaybackLicense", {
    method: "POST",
    body: "license",
  })

  assert.equal(lyrics.status, 418)
  assert.equal(cert.status, 418)
  assert.equal(license.status, 418)
  assert.equal(await lyrics.text(), "ok")
  assert.deepEqual(seen, [
    "GET https://lrclib.net/api/get?q=1",
    "GET https://play.itunes.apple.com/WebObjects/MZPlay.woa/wa/widevineCert",
    "POST https://play.itunes.apple.com/WebObjects/MZPlay.woa/wa/acquireWebPlaybackLicense",
  ])
})

test("a cancelled request does not poison the next identical request", async () => {
  let calls = 0
  installMock((_input, init) => {
    calls += 1
    if (calls === 1) {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted.", "AbortError"))
        })
      })
    }
    return Promise.resolve(partial())
  })

  const controller = new AbortController()
  const first = fetch(AUDIO_URL, audioInit({ signal: controller.signal }))
  await flush()
  assert.equal(calls, 1)
  controller.abort()
  const second = fetch(AUDIO_URL, audioInit())
  await assert.rejects(() => first)
  const response = await second
  assert.equal(calls, 2)
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), BYTES)
})

test("shared Range 200 responses can each be read", async () => {
  let calls = 0
  let release: ((value: Response) => void) | undefined
  installMock(() => {
    calls += 1
    return new Promise((resolve) => {
      release = resolve
    })
  })

  const first = fetch(AUDIO_URL, audioInit())
  const second = fetch(AUDIO_URL, audioInit())
  await flush()
  assert.equal(calls, 1)
  release?.(partial(BYTES, 200))
  const [a, b] = await Promise.all([first, second])
  assert.equal(a.status, 200)
  assert.equal(b.status, 200)
  assert.deepEqual(new Uint8Array(await a.arrayBuffer()), BYTES)
  assert.deepEqual(new Uint8Array(await b.arrayBuffer()), BYTES)
})

test("audio and manifest reject other failure statuses", async () => {
  for (const status of [400, 401, 416]) {
    resetPlaybackFetchForTests()
    installMock(async () => new Response("nope", { status }))
    await assert.rejects(() => fetch(AUDIO_URL, audioInit()))
    assert.equal(takeExpiredAsset(), false, String(status))
    await assert.rejects(() => fetch(MANIFEST_URL))
    assert.equal(takeExpiredAsset(), false, String(status))
  }
})

test("four identical webPlayback requests share one fetch and each can read", async () => {
  let calls = 0
  let release: ((value: Response) => void) | undefined
  installMock(() => {
    calls += 1
    return new Promise((resolve) => {
      release = resolve
    })
  })

  const pending = [1, 2, 3, 4].map(() => fetch(INFO_URL, infoInit()))
  await flush()
  assert.equal(calls, 1)
  release?.(new Response("playback-info", { status: 200, headers: { "Content-Type": "application/json" } }))
  const responses = await Promise.all(pending)
  for (const response of responses) {
    assert.equal(await response.text(), "playback-info")
  }
})

test("webPlayback requests with a different body or token are sent separately", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    return new Response(`body-${calls}`, { status: 200 })
  })

  const [a, b, c] = await Promise.all([
    fetch(INFO_URL, infoInit()),
    fetch(INFO_URL, infoInit({ body: "{\"id\":\"song-2\"}" })),
    fetch(
      INFO_URL,
      infoInit({
        headers: {
          Authorization: "Bearer dev-token",
          "X-Apple-Music-User-Token": "other-user",
        },
      })
    ),
  ])
  assert.equal(calls, 3)
  assert.equal(await a.text(), "body-1")
  assert.equal(await b.text(), "body-2")
  assert.equal(await c.text(), "body-3")
})

test("a failed webPlayback request is not reused by the next identical request", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    if (calls <= 3) throw new TypeError("Failed to fetch")
    return new Response("playback-info", { status: 200 })
  })

  const first = fetch(INFO_URL, infoInit())
  await flush()
  await tick(200)
  await tick(600)
  await assert.rejects(() => first)
  assert.equal(calls, 3)
  const second = await fetch(INFO_URL, infoInit())
  assert.equal(calls, 4)
  assert.equal(await second.text(), "playback-info")
})

test("no-store certificate requests always go out and fill the cache", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    return new Response(CERT_BYTES, {
      status: 200,
      headers: { "Content-Type": "application/octet-stream" },
    })
  })

  await fetch(`${CERT_URL}?t=1`, { cache: "no-store" })
  await fetch(`${CERT_URL}?t=2`, { cache: "no-store" })
  assert.equal(calls, 2)
  const cached = await fetch(`${CERT_URL}?t=3`)
  assert.equal(calls, 2)
  assert.deepEqual(new Uint8Array(await cached.arrayBuffer()), CERT_BYTES)
})

test("a remembered certificate is returned even when t changes", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    return new Response(CERT_BYTES, { status: 200 })
  })

  const first = await fetch(`${CERT_URL}?t=10`)
  const second = await fetch(`${CERT_URL}?t=20`)
  assert.equal(calls, 1)
  assert.deepEqual(new Uint8Array(await first.arrayBuffer()), CERT_BYTES)
  assert.deepEqual(new Uint8Array(await second.arrayBuffer()), CERT_BYTES)
})

test("an xml certificate response is not remembered", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    return new Response("<?xml version=\"1.0\"?><error/>", {
      status: 200,
      headers: { "Content-Type": "application/xml" },
    })
  })

  const first = await fetch(`${CERT_URL}?t=1`)
  const second = await fetch(`${CERT_URL}?t=2`)
  assert.equal(calls, 2)
  assert.equal(await first.text(), "<?xml version=\"1.0\"?><error/>")
  assert.equal(await second.text(), "<?xml version=\"1.0\"?><error/>")
})

test("mutating returned certificate bytes does not change the next result", async () => {
  installMock(async () => new Response(CERT_BYTES, { status: 200 }))

  const first = new Uint8Array(await (await fetch(`${CERT_URL}?t=1`)).arrayBuffer())
  first[0] = 99
  const second = new Uint8Array(await (await fetch(`${CERT_URL}?t=2`)).arrayBuffer())
  assert.deepEqual(second, CERT_BYTES)
})

function stalledBody(status = 200): Response {
  return new Response(new ReadableStream({ start() {} }), { status })
}

test("retries webPlayback when the body stalls after headers", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    if (calls === 1) return stalledBody()
    return new Response("playback-info", { status: 200 })
  })

  const pending = fetch(INFO_URL, infoInit())
  await flush()
  assert.equal(calls, 1)
  await tick(8_000)
  await tick(200)
  const response = await pending
  assert.equal(calls, 2)
  assert.equal(await response.text(), "playback-info")
})

test("stalled webPlayback bodies fail every waiter and the next request is new", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    if (calls <= 3) return stalledBody()
    return new Response("playback-info", { status: 200 })
  })

  const waiters = [1, 2, 3, 4].map(() => fetch(INFO_URL, infoInit()))
  await flush()
  assert.equal(calls, 1)
  await tick(8_000)
  await tick(200)
  await tick(8_000)
  await tick(600)
  await tick(8_000)
  for (const waiter of waiters) await assert.rejects(() => waiter)
  assert.equal(calls, 3)

  const next = await fetch(INFO_URL, infoInit())
  assert.equal(calls, 4)
  assert.equal(await next.text(), "playback-info")
})

test("retries webPlayback when the body drops while reading", async () => {
  let calls = 0
  installMock(async () => {
    calls += 1
    if (calls === 1) {
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("partial"))
            controller.error(new TypeError("network dropped"))
          },
        }),
        { status: 200 }
      )
    }
    return new Response("playback-info", { status: 200 })
  })

  const pending = fetch(INFO_URL, infoInit())
  await flush()
  await tick(200)
  const response = await pending
  assert.equal(calls, 2)
  assert.equal(await response.text(), "playback-info")
})

test("installPlaybackFetch wraps fetch only once", async () => {
  let calls = 0
  globalThis.fetch = (async () => {
    calls += 1
    return partial()
  }) as typeof fetch
  installPlaybackFetch()
  const wrapped = globalThis.fetch
  installPlaybackFetch()
  assert.equal(globalThis.fetch, wrapped)
  await fetch(AUDIO_URL, audioInit())
  assert.equal(calls, 1)
})
