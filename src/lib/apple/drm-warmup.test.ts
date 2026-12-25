import assert from "node:assert/strict"
import { describe, it, type TestContext } from "node:test"

import { createDrmWarmup } from "./drm-warmup"
import type { MusicKitInstance } from "./musickit-client"

const flush = () => new Promise<void>((resolve) => setImmediate(resolve))

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => { resolve = yes })
  return { promise, resolve }
}

function fixture(t: TestContext, idle = true) {
  let nextId = 0
  const scheduled = new Map<number, () => void>()
  const idleCallbacks: (() => void)[] = []
  const timeouts: number[] = []
  const cancelled: number[] = []
  const listeners = new Set<(event: unknown) => void>()
  const keys = {
    createSession: t.mock.fn(),
    setServerCertificate: t.mock.fn(),
  } as unknown as MediaKeys
  const createMediaKeys = t.mock.fn(async () => keys)
  const access = { createMediaKeys } as unknown as MediaKeySystemAccess
  const request = t.mock.fn(async function (
    this: Navigator,
    keySystem: string,
    configurations: MediaKeySystemConfiguration[]
  ) {
    assert.equal(this, navigator)
    assert.equal(keySystem, "com.widevine.alpha")
    assert.deepEqual(configurations, [{
      initDataTypes: ["cenc", "keyids"],
      audioCapabilities: [{ contentType: "audio/mp4;codecs=\"mp4a.40.2\"" }],
      distinctiveIdentifier: "optional",
      persistentState: "required",
    }])
    return access
  })
  const browser = {
    setTimeout: (callback: () => void, delay: number) => {
      timeouts.push(delay)
      scheduled.set(++nextId, callback)
      return nextId
    },
    clearTimeout: (id: number) => { cancelled.push(id); scheduled.delete(id) },
    ...(idle ? {
      requestIdleCallback: (callback: () => void) => {
        idleCallbacks.push(callback)
        scheduled.set(++nextId, callback)
        return nextId
      },
      cancelIdleCallback: (id: number) => { cancelled.push(id); scheduled.delete(id) },
    } : {}),
  }
  const mediaNavigator = { requestMediaKeySystemAccess: request }
  for (const [name, value] of [["window", browser], ["navigator", mediaNavigator]] as const) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, value })
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous)
      else Reflect.deleteProperty(globalThis, name)
    })
  }
  const music = {
    isAuthorized: true,
    previewOnly: false,
    isPlaying: false,
    nowPlayingItem: undefined as object | undefined,
    addEventListener: (name: string, listener: (event: unknown) => void) => {
      assert.equal(name, "authorizationStatusDidChange")
      listeners.add(listener)
    },
    removeEventListener: (name: string, listener: (event: unknown) => void) => {
      assert.equal(name, "authorizationStatusDidChange")
      listeners.delete(listener)
    },
  }
  return {
    music, mk: music as unknown as MusicKitInstance, browser, mediaNavigator, keys, access, request, createMediaKeys,
    scheduled, cancelled, idleCallbacks, timeouts, listeners, warmUp: createDrmWarmup(),
    authorize: () => { for (const listener of listeners) listener({}) },
    runIdle: () => {
      const callbacks = [...scheduled.values()]
      scheduled.clear()
      for (const callback of callbacks) callback()
    },
  }
}

describe("warmUpDrm", () => {
  it("starts only at idle and uses MusicKit's audio configuration without sessions or network requests", async (t) => {
    const f = fixture(t)
    const request = t.mock.method(globalThis, "fetch", async () => { throw new Error("Unexpected network request") })
    const stop = f.warmUp(f.mk)
    t.after(stop)
    assert.equal(f.request.mock.callCount(), 0)
    assert.equal(f.createMediaKeys.mock.callCount(), 0)
    assert.equal(f.timeouts.length, 0)
    assert.equal(f.scheduled.size, 1)
    f.runIdle()
    await flush()
    assert.equal(f.request.mock.callCount(), 1)
    assert.equal(f.createMediaKeys.mock.callCount(), 1)
    assert.equal(request.mock.callCount(), 0)
    assert.equal((f.keys.createSession as typeof f.createMediaKeys).mock.callCount(), 0)
    assert.equal((f.keys.setServerCertificate as typeof f.createMediaKeys).mock.callCount(), 0)
  })

  it("waits for sign-in and rechecks preview mode on the authorization event", async (t) => {
    const f = fixture(t)
    f.music.isAuthorized = false
    f.music.previewOnly = true
    const stop = f.warmUp(f.mk)
    t.after(stop)
    f.runIdle()
    await flush()
    assert.equal(f.scheduled.size, 0)
    assert.equal(f.request.mock.callCount(), 0)
    f.music.isAuthorized = true
    f.authorize()
    assert.equal(f.scheduled.size, 0)
    f.music.previewOnly = false
    f.authorize()
    assert.equal(f.scheduled.size, 1)
    f.runIdle()
    await flush()
    assert.equal(f.createMediaKeys.mock.callCount(), 1)
    stop()
    assert.equal(f.listeners.size, 0)
  })

  it("cancels a scheduled attempt when authorization is revoked before idle", async (t) => {
    const f = fixture(t)
    t.after(f.warmUp(f.mk))
    f.music.isAuthorized = false
    f.authorize()
    assert.equal(f.scheduled.size, 0)
    f.runIdle()
    await flush()
    assert.equal(f.request.mock.callCount(), 0)
  })

  it("creates keys once across concurrent callers and keeps that state after cleanup", async (t) => {
    const f = fixture(t)
    const first = f.warmUp(f.mk)
    const second = f.warmUp(f.mk)
    t.after(first)
    t.after(second)
    f.runIdle()
    await flush()
    first()
    second()
    const third = f.warmUp({ ...f.mk })
    t.after(third)
    f.runIdle()
    await flush()
    assert.equal(f.request.mock.callCount(), 1)
    assert.equal(f.createMediaKeys.mock.callCount(), 1)
    assert.equal(f.scheduled.size, 0)
  })

  it("survives Strict Mode setup, cleanup and setup without duplicate CDM creation", async (t) => {
    const f = fixture(t)
    f.warmUp(f.mk)()
    const stop = f.warmUp(f.mk)
    t.after(stop)
    assert.equal(f.cancelled.length, 1)
    f.runIdle()
    await flush()
    assert.equal(f.request.mock.callCount(), 1)
    assert.equal(f.createMediaKeys.mock.callCount(), 1)
  })

  it("skips native FairPlay browsers", async (t) => {
    const f = fixture(t)
    Object.assign(f.browser, { WebKitMediaKeys: {} })
    f.warmUp(f.mk)()
    f.runIdle()
    await flush()
    assert.equal(f.request.mock.callCount(), 0)
    assert.equal(f.listeners.size, 0)
  })

  it("skips browsers without the EME API", async (t) => {
    const f = fixture(t)
    Reflect.deleteProperty(f.mediaNavigator, "requestMediaKeySystemAccess")
    f.warmUp(f.mk)()
    assert.equal(f.scheduled.size, 0)
    assert.equal(f.listeners.size, 0)
  })

  it("skips active playback and items whose playback has already started loading", async (t) => {
    const f = fixture(t)
    f.music.isPlaying = true
    const stop = f.warmUp(f.mk)
    t.after(stop)
    assert.equal(f.scheduled.size, 0)
    f.music.isPlaying = false
    f.music.nowPlayingItem = { id: "playing" }
    f.authorize()
    f.runIdle()
    await flush()
    assert.equal(f.request.mock.callCount(), 0)
  })

  it("rechecks playback at idle before requesting access", async (t) => {
    const f = fixture(t)
    t.after(f.warmUp(f.mk))
    f.music.isPlaying = true
    f.runIdle()
    await flush()
    assert.equal(f.request.mock.callCount(), 0)
  })

  it("cleanup cancels idle work, removes the listener and guards an already dispatched callback", async (t) => {
    const f = fixture(t)
    const stop = f.warmUp(f.mk)
    const callback = f.idleCallbacks[0]
    stop()
    assert.equal(f.listeners.size, 0)
    assert.equal(f.scheduled.size, 0)
    callback()
    f.authorize()
    await flush()
    assert.equal(f.request.mock.callCount(), 0)
  })

  it("does not create keys if cleanup happens while access negotiation is pending", async (t) => {
    const f = fixture(t)
    const access = deferred<MediaKeySystemAccess>()
    f.request.mock.mockImplementation(() => access.promise)
    const stop = f.warmUp(f.mk)
    f.runIdle()
    stop()
    access.resolve(f.access)
    await flush()
    assert.equal(f.createMediaKeys.mock.callCount(), 0)
  })

  it("does not create keys if playback starts while access negotiation is pending", async (t) => {
    const f = fixture(t)
    const access = deferred<MediaKeySystemAccess>()
    f.request.mock.mockImplementation(() => access.promise)
    t.after(f.warmUp(f.mk))
    f.runIdle()
    f.music.isPlaying = true
    access.resolve(f.access)
    await flush()
    assert.equal(f.createMediaKeys.mock.callCount(), 0)
  })

  it("uses a cancellable delayed timeout when idle callbacks are unavailable", async (t) => {
    const f = fixture(t, false)
    f.warmUp(f.mk)()
    assert.deepEqual(f.timeouts, [200])
    assert.equal(f.scheduled.size, 0)
    const stop = f.warmUp(f.mk)
    t.after(stop)
    assert.equal(f.request.mock.callCount(), 0)
    f.runIdle()
    await flush()
    assert.equal(f.createMediaKeys.mock.callCount(), 1)
  })

  for (const phase of ["access throw", "access rejection", "key creation rejection"] as const) {
    it(`silently ignores ${phase} and does not retry`, async (t) => {
      const f = fixture(t)
      const error = t.mock.method(console, "error", () => {})
      const warn = t.mock.method(console, "warn", () => {})
      if (phase === "access throw") f.request.mock.mockImplementation(() => { throw new Error("EME unavailable") })
      if (phase === "access rejection") f.request.mock.mockImplementation(async () => { throw new Error("Not supported") })
      if (phase === "key creation rejection") {
        f.createMediaKeys.mock.mockImplementation(async () => { throw new Error("CDM unavailable") })
      }
      const stop = f.warmUp(f.mk)
      t.after(stop)
      f.runIdle()
      await flush()
      f.authorize()
      t.after(f.warmUp(f.mk))
      f.runIdle()
      await flush()
      assert.equal(f.request.mock.callCount(), 1)
      assert.equal(f.createMediaKeys.mock.callCount(), phase === "key creation rejection" ? 1 : 0)
      assert.equal(error.mock.callCount(), 0)
      assert.equal(warn.mock.callCount(), 0)
    })
  }
})
