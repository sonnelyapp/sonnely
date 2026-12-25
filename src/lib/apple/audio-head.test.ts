import assert from "node:assert/strict"
import { describe, it, type TestContext } from "node:test"

import { audioHeadAssetURL, audioHeadURL, createAudioHeadPrefetcher, parseAudioHead } from "./audio-head"
import type { MusicKitInstance } from "./musickit-client"
import { prepareQueueItem, prepareTrack, takePrepared, watchQueuePreparation } from "./prepare"
import type { PlayableTrack } from "../types"

const manifest = [
  "#EXTM3U",
  '#EXT-X-MAP:URI="audio.mp4?token=segment",BYTERANGE="32@128"',
  "#EXT-X-BYTERANGE:256@160",
  "audio.mp4",
  "#EXT-X-BYTERANGE:512@416",
].join("\n")

function item(id: string) {
  return { id, assets: [{ flavor: "28:ctrp256", URL: `https://example.test/${id}/index.m3u8?token=manifest` }] }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve))

function browser(t: TestContext, target: object = new EventTarget()) {
  for (const [name, value] of [["window", target], ["navigator", { onLine: true }]] as const) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, value })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original)
      else Reflect.deleteProperty(globalThis, name)
    })
  }
}

describe("audio head parsing", () => {
  it("uses the first matching flavor within the bitrate, preserving asset order", () => {
    const assets = [
      { flavor: "28:cbcp256", URL: "fairplay" },
      { flavor: "28:ctrp256", URL: "high" },
      { flavor: "2:CTRP64", URL: "standard" },
    ]
    assert.equal(audioHeadAssetURL({ assets }, 256), "high")
    assert.equal(audioHeadAssetURL({ assets: assets.slice().reverse() }, 256), "standard")
    assert.equal(audioHeadAssetURL({ assets }, 64), "standard")
    assert.equal(audioHeadAssetURL({ assets }, 32), undefined)
    assert.equal(audioHeadAssetURL({}, 256), undefined)
  })

  it("replaces the final slash-separated component including the manifest query", () => {
    assert.equal(audioHeadURL("https://example.test/a/index.m3u8?x=1", "audio.mp4?y=2"),
      "https://example.test/a/audio.mp4?y=2")
    assert.equal(audioHeadURL("https://example.test/a/index.m3u8?x=/tail", "../audio.mp4"),
      "https://example.test/a/index.m3u8?x=/../audio.mp4")
  })

  it("reads nonzero offsets and the first segment only, including CRLF manifests", () => {
    const expected = { url: "https://example.test/a/audio.mp4?token=segment", ranges: ["bytes=128-159", "bytes=160-415"] }
    assert.deepEqual(parseAudioHead(manifest, "https://example.test/a/index.m3u8?x=1"), expected)
    assert.deepEqual(parseAudioHead(manifest.replaceAll("\n", "\r\n"), "https://example.test/a/index.m3u8"), expected)
    assert.deepEqual(parseAudioHead(manifest.replace('URI="audio.mp4?token=segment",BYTERANGE="32@128"',
      'BYTERANGE="32@128",URI="audio.mp4?token=segment"'), "https://example.test/a/index.m3u8"), expected)
  })

  it("handles offset zero and declines missing, implicit, zero-length or unsafe ranges", () => {
    assert.equal(parseAudioHead(manifest.replace("32@128", "32@0"), "https://example.test/index")?.ranges[0],
      "bytes=0-31")
    for (const changed of ["", manifest.replace("32@128", "0@128"), manifest.replace("256@160", "256"),
      manifest.replace("32@128", "32@9007199254740991"), manifest.replace("URI=", "OTHER=")]) {
      assert.equal(parseAudioHead(changed, "https://example.test/index"), null)
    }
  })
})

describe("audio head prefetching", () => {
  it("gets the manifest, initialization bytes and first segment sequentially at low priority", async () => {
    const calls: { url: string; options?: RequestInit }[] = []
    const body = deferred<ArrayBuffer>()
    const prefetch = createAudioHeadPrefetcher({ isAvailable: () => true, request: async (url, options) => {
      calls.push({ url: String(url), options })
      if (calls.length === 1) return new Response(manifest)
      if (calls.length === 2) return { ok: true, arrayBuffer: () => body.promise } as Response
      return new Response("segment")
    } })
    const done = prefetch(item("a"), 256)
    await flush()
    assert.equal(calls.length, 2)
    body.resolve(new ArrayBuffer(32))
    await done
    assert.deepEqual(calls.map(({ url, options }) => [url, options?.headers, options?.priority]), [
      ["https://example.test/a/index.m3u8?token=manifest", undefined, "low"],
      ["https://example.test/a/audio.mp4?token=segment", { Range: "bytes=128-159" }, "low"],
      ["https://example.test/a/audio.mp4?token=segment", { Range: "bytes=160-415" }, "low"],
    ])
  })

  it("limits active songs to two and starts the newest waiting song first", async () => {
    const starts: string[] = []
    const gates = new Map<string, ReturnType<typeof deferred<Response>>>()
    let active = 0
    let maximum = 0
    const prefetch = createAudioHeadPrefetcher({ isAvailable: () => true, request: (url) => {
      const key = String(url).split("/")[3]
      starts.push(key)
      active++
      maximum = Math.max(maximum, active)
      const gate = deferred<Response>()
      gates.set(key, gate)
      return gate.promise.finally(() => { active-- })
    } })
    const jobs = ["a", "b", "c", "d"].map((id) => prefetch(item(id), 256))
    assert.deepEqual(starts, ["a", "b"])
    gates.get("a")!.resolve(new Response("invalid"))
    await flush()
    assert.deepEqual(starts, ["a", "b", "d"])
    gates.get("b")!.reject(new Error("offline"))
    await flush()
    assert.deepEqual(starts, ["a", "b", "d", "c"])
    gates.get("c")!.resolve(new Response("invalid"))
    gates.get("d")!.resolve(new Response("invalid"))
    await Promise.all(jobs)
    assert.equal(maximum, 2)
  })

  it("deduplicates pending songs and suppresses repeats for ten minutes", async () => {
    let now = 0
    let calls = 0
    const gate = deferred<Response>()
    const prefetch = createAudioHeadPrefetcher({ isAvailable: () => true, now: () => now, request: async () => {
      calls++
      return calls === 1 ? gate.promise : new Response("invalid")
    } })
    const first = prefetch(item("a"), 256)
    assert.equal(prefetch(item("a"), 256), first)
    gate.resolve(new Response("invalid"))
    await first
    now = 599_999
    await prefetch(item("a"), 256)
    assert.equal(calls, 1)
    now = 600_000
    await prefetch(item("a"), 256)
    assert.equal(calls, 2)
  })

  it("silently handles fetch, HTTP and body failures", async () => {
    for (const request of [
      async () => { throw new Error("network") },
      async () => new Response("failure", { status: 503 }),
      async () => ({ ok: true, text: async () => { throw new Error("body") } }) as Response,
      async (url: RequestInfo | URL) => String(url).includes("m3u8") ? new Response(manifest) :
        ({ ok: true, arrayBuffer: async () => { throw new Error("segment body") } }) as Response,
    ]) {
      await assert.doesNotReject(createAudioHeadPrefetcher({ request, isAvailable: () => true })(item("a"), 256))
    }
  })

  it("skips unsupported assets, offline browsers, and native FairPlay", async (t) => {
    browser(t)
    const request = t.mock.fn(async () => new Response(manifest))
    const prefetch = createAudioHeadPrefetcher({ request })
    await prefetch({ id: "none" }, 256)
    Object.assign(navigator, { onLine: false })
    await prefetch(item("offline"), 256)
    Object.assign(navigator, { onLine: true })
    Object.assign(window, { WebKitMediaKeys: {} })
    await prefetch(item("mac"), 256)
    assert.equal(request.mock.callCount(), 0)
  })

  it("stops later range requests when the queue becomes obsolete or connectivity is lost", async () => {
    let valid = true
    let calls = 0
    const prefetch = createAudioHeadPrefetcher({ isAvailable: () => true, request: async () => {
      calls++
      valid = false
      return new Response(manifest)
    } })
    await prefetch(item("a"), 256, () => valid)
    assert.equal(calls, 1)
  })
})

function queueFixture(t: TestContext) {
  browser(t)
  const listeners = new Map<string, Set<(event: unknown) => void>>()
  const calls: object[] = []
  const items = ["previous", "current", "next", "second"].map((id) => ({ id, type: "song", isPreparedToPlay: false }))
  const service = { prepareToPlay: async (item: { isPreparedToPlay: boolean }) => {
    calls.push(item)
    item.isPreparedToPlay = true
  } }
  const music = {
    isAuthorized: true, previewOnly: false, bitrate: 256, isPlaying: true, repeatMode: 0,
    currentPlaybackTime: 0, nowPlayingItem: items[1], queue: { items, position: 1 },
    _services: { mediaItemPlayback: service },
    addEventListener: (name: string, fn: (event: unknown) => void) => {
      if (!listeners.has(name)) listeners.set(name, new Set())
      listeners.get(name)!.add(fn)
    },
    removeEventListener: (name: string, fn: (event: unknown) => void) => { listeners.get(name)?.delete(fn) },
  }
  let now = 0
  t.mock.method(Date, "now", () => now)
  const emit = (name: string) => { for (const fn of listeners.get(name) ?? []) fn({}) }
  const tick = (seconds = 1) => {
    now += seconds * 1000
    music.currentPlaybackTime += seconds
    emit("playbackTimeDidChange")
  }
  return { music, mk: music as unknown as MusicKitInstance, items, calls, service, listeners, emit, tick }
}

describe("queue preparation", () => {
  it("prepares the actual next, second-next and previous objects after five healthy seconds", async (t) => {
    const f = queueFixture(t)
    const stop = watchQueuePreparation(f.mk, () => false)
    t.after(stop)
    for (let i = 0; i < 5; i++) f.tick()
    assert.equal(f.calls.length, 0)
    f.tick()
    await flush()
    assert.deepEqual(f.calls, [f.items[2], f.items[3], f.items[0]])
    f.tick()
    await flush()
    assert.equal(f.calls.length, 3)
    stop()
    assert.ok([...f.listeners.values()].every((set) => set.size === 0))
  })

  it("fetches only the head for objects MusicKit already prepared", async (t) => {
    const f = queueFixture(t)
    const prepared = { ...item("prepared-neighbor"), isPreparedToPlay: true }
    const request = t.mock.method(globalThis, "fetch", async () => new Response("invalid"))
    await prepareQueueItem(f.mk, prepared)
    assert.equal(f.calls.length, 0)
    assert.equal(request.mock.callCount(), 1)
  })

  it("skips stations, previews, unauthorized, offline and repeat-one playback", async (t) => {
    const f = queueFixture(t)
    let station = true
    const stop = watchQueuePreparation(f.mk, () => station)
    t.after(stop)
    const scenarios = [
      () => { station = true },
      () => { station = false; f.music.previewOnly = true },
      () => { f.music.previewOnly = false; f.music.isAuthorized = false },
      () => { f.music.isAuthorized = true; Object.assign(navigator, { onLine: false }) },
      () => { Object.assign(navigator, { onLine: true }); f.music.repeatMode = 1 },
    ]
    for (const scenario of scenarios) {
      scenario()
      for (let i = 0; i < 7; i++) f.tick()
    }
    await flush()
    assert.equal(f.calls.length, 0)
  })

  it("restarts the healthy interval after fast skips, seeks, pauses and queue edits", async (t) => {
    const f = queueFixture(t)
    const stop = watchQueuePreparation(f.mk, () => false)
    t.after(stop)
    for (const event of ["nowPlayingItemDidChange", "queuePositionDidChange", "playbackStateDidChange",
      "queueItemsDidChange", "shuffleModeDidChange"]) {
      for (let i = 0; i < 4; i++) f.tick()
      f.emit(event)
    }
    f.tick(60)
    assert.equal(f.calls.length, 0)
    for (let i = 0; i < 6; i++) f.tick()
    await flush()
    assert.equal(f.calls.length, 3)
  })

  it("uses MusicKit's shuffled order and wraps repeat-all without preparing the current item", async (t) => {
    const f = queueFixture(t)
    f.music.queue.items = [f.items[3], f.items[1], f.items[0], f.items[2]]
    f.music.queue.position = 3
    f.music.nowPlayingItem = f.items[2]
    f.music.repeatMode = 2
    const stop = watchQueuePreparation(f.mk, () => false)
    t.after(stop)
    for (let i = 0; i < 6; i++) f.tick()
    await flush()
    assert.deepEqual(f.calls, [f.items[3], f.items[1], f.items[0]])
  })

  it("cancels remaining neighbors when the queue changes or the watcher is cleaned up", async (t) => {
    const f = queueFixture(t)
    const gate = deferred<void>()
    t.mock.method(f.service, "prepareToPlay", async (item: { isPreparedToPlay: boolean }) => {
      f.calls.push(item)
      await gate.promise
      item.isPreparedToPlay = true
    })
    const stop = watchQueuePreparation(f.mk, () => false)
    for (let i = 0; i < 6; i++) f.tick()
    assert.equal(f.calls.length, 1)
    f.emit("queueItemsDidChange")
    stop()
    gate.resolve()
    await flush()
    assert.equal(f.calls.length, 1)
  })
})

describe("pending click preparation", () => {
  it("reuses ready metadata during preload without awaiting or returning incomplete objects", async (t) => {
    browser(t)
    const gate = deferred<void>()
    const created: { isPreparedToPlay: boolean }[] = []
    class MediaItem {
      isPreparedToPlay = false
      constructor() { created.push(this) }
    }
    Object.assign(window, { MusicKit: { MediaItem } })
    const prepare = t.mock.fn(() => gate.promise)
    const music = { isAuthorized: true, previewOnly: false, _services: { mediaItemPlayback: { prepareToPlay: prepare } } }
    const track = { id: "pending-test", playParams: { id: "pending-test" } } as PlayableTrack
    prepareTrack(music as unknown as MusicKitInstance, track)
    prepareTrack(music as unknown as MusicKitInstance, track)
    await flush()
    assert.equal(prepare.mock.callCount(), 1)
    assert.equal(takePrepared(track), null)
    created[0].isPreparedToPlay = true
    assert.equal(takePrepared(track), created[0])
    assert.equal(takePrepared(track), null)
    gate.resolve()
    await flush()
    assert.equal(takePrepared(track), null)
  })
})
