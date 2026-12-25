/** Hardens MusicKit media fetches so a dropped segment does not stop playback. */

export type PlaybackRequestKind = "audio" | "manifest" | "info" | "certificate"

const AUDIO_HOST_PREFIX = "aod"
const AUDIO_HOST_SUFFIX = ".itunes.apple.com"
const INFO_HOST = "play.itunes.apple.com"
const RANGE_RE = /^bytes=(\d+)-(\d+)$/i

const IDLE_MS = 6_000
const BUDGET_MS = 60_000
const OFFLINE_WAIT_MS = 120_000
const CACHE_TTL_MS = 10 * 60_000
const CACHE_MAX_BYTES = 16 * 1024 * 1024
const AUDIO_CACHE_BEFORE = 700_000
const BACKOFF_MS = [200, 500, 1_000, 2_000, 4_000]
const INFO_TIMEOUT_MS = 8_000
const INFO_RETRY_DELAYS_MS = [200, 600]
const INFO_MAX_ATTEMPTS = 3
const CERT_TTL_MS = 60 * 60_000

type CacheEntry = {
  bytes: Uint8Array
  status: number
  statusText: string
  contentType: string | null
  contentRange: string | null
  savedAt: number
  lastUsed: number
}

type Inflight = {
  promise: Promise<CacheEntry | Response>
  waiters: number
  abort: AbortController
}

const cache = new Map<string, CacheEntry>()
const inflight = new Map<string, Inflight>()
const infoInflight = new Map<string, Promise<CacheEntry>>()
let certificate: CacheEntry | null = null
let cacheBytes = 0
let expiredAsset = false
let generation = 0
let installed = false
let originalFetch: typeof fetch | null = null

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input
  if (input instanceof URL) return input.href
  return input.url
}

function requestMethod(input: RequestInfo | URL, init?: RequestInit): string {
  if (init?.method) return init.method.toUpperCase()
  if (typeof Request !== "undefined" && input instanceof Request) return input.method.toUpperCase()
  return "GET"
}

function requestHeaders(input: RequestInfo | URL, init?: RequestInit): Headers {
  if (init?.headers) return new Headers(init.headers)
  if (typeof Request !== "undefined" && input instanceof Request) return input.headers
  return new Headers()
}

function parseUrl(raw: string): URL | null {
  try {
    return new URL(raw)
  } catch {
    return null
  }
}

function isAodHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  return host.startsWith(AUDIO_HOST_PREFIX) && host.endsWith(AUDIO_HOST_SUFFIX)
}

function rangeHeader(headers: Headers): string | null {
  return headers.get("Range")
}

/** Classify a fetch as audio, manifest, webPlayback info, Widevine certificate, or unrelated. */
export function classifyPlaybackRequest(
  input: RequestInfo | URL,
  init?: RequestInit
): PlaybackRequestKind | null {
  const url = parseUrl(requestUrl(input))
  if (!url || url.protocol !== "https:") return null
  const method = requestMethod(input, init)
  const headers = requestHeaders(input, init)

  if (method === "GET" && isAodHost(url.hostname)) {
    if (url.pathname.endsWith(".m3u8")) return "manifest"
    const range = rangeHeader(headers)
    if (range && RANGE_RE.test(range.trim())) return "audio"
  }

  if (
    method === "POST" &&
    url.hostname.toLowerCase() === INFO_HOST &&
    url.pathname.endsWith("/webPlayback")
  ) {
    return "info"
  }

  if (
    method === "GET" &&
    url.hostname.toLowerCase() === INFO_HOST &&
    url.pathname.endsWith("/widevineCert")
  ) {
    return "certificate"
  }

  return null
}

function cacheKey(input: RequestInfo | URL, init?: RequestInit): string {
  const range = rangeHeader(requestHeaders(input, init)) ?? ""
  return `${requestUrl(input)}\n${range}`
}

function requestedRange(
  init: RequestInit | undefined,
  input: RequestInfo | URL
): { start: number; end: number } | null {
  const range = rangeHeader(requestHeaders(input, init))
  if (!range) return null
  const match = RANGE_RE.exec(range.trim())
  if (!match) return null
  return { start: Number(match[1]), end: Number(match[2]) }
}

function abortError(signal?: AbortSignal | null): unknown {
  return signal?.reason ?? new DOMException("The operation was aborted.", "AbortError")
}

function throwIfAborted(signal?: AbortSignal | null) {
  if (signal?.aborted) throw abortError(signal)
}

function eventTarget(): EventTarget {
  if (typeof window !== "undefined") return window
  return globalThis as unknown as EventTarget
}

function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false
}

function delay(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    throwIfAborted(signal)
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError(signal))
    }
    signal?.addEventListener("abort", onAbort, { once: true })
  })
}

function backoffMs(retryIndex: number): number {
  return BACKOFF_MS[Math.min(retryIndex, BACKOFF_MS.length - 1)]
}

function waitForOnline(signal?: AbortSignal | null): Promise<void> {
  if (!isOffline()) return Promise.resolve()
  return new Promise((resolve, reject) => {
    throwIfAborted(signal)
    const target = eventTarget()
    const timer = setTimeout(() => {
      cleanup()
      reject(new Error("offline timeout"))
    }, OFFLINE_WAIT_MS)
    const onOnline = () => {
      cleanup()
      resolve()
    }
    const onAbort = () => {
      cleanup()
      reject(abortError(signal))
    }
    const cleanup = () => {
      clearTimeout(timer)
      target.removeEventListener("online", onOnline)
      signal?.removeEventListener("abort", onAbort)
    }
    target.addEventListener("online", onOnline)
    signal?.addEventListener("abort", onAbort, { once: true })
  })
}

function mergeSignals(a?: AbortSignal | null, b?: AbortSignal | null): AbortSignal | undefined {
  if (a && b) return AbortSignal.any([a, b])
  return a ?? b ?? undefined
}

async function readBodyWithIdle(
  response: Response,
  idle: AbortController,
  callerSignal?: AbortSignal | null
): Promise<Uint8Array> {
  if (!response.body) {
    const buffer = new Uint8Array(await response.arrayBuffer())
    throwIfAborted(callerSignal)
    return buffer
  }

  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    while (true) {
      throwIfAborted(callerSignal)
      const chunk = await readChunk(reader, idle, callerSignal)
      if (chunk.done) break
      if (chunk.value && chunk.value.byteLength > 0) {
        chunks.push(chunk.value)
        total += chunk.value.byteLength
      }
    }
  } finally {
    reader.releaseLock()
  }

  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.byteLength
  }
  return out
}

function readChunk(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  idle: AbortController,
  callerSignal?: AbortSignal | null
): Promise<ReadableStreamReadResult<Uint8Array>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      idle.abort()
      reject(new Error("idle timeout"))
    }, IDLE_MS)
    const onCallerAbort = () => {
      idle.abort()
      clearTimeout(timer)
      reject(abortError(callerSignal))
    }
    callerSignal?.addEventListener("abort", onCallerAbort, { once: true })
    reader.read().then(
      (result) => {
        clearTimeout(timer)
        callerSignal?.removeEventListener("abort", onCallerAbort)
        resolve(result)
      },
      (error: unknown) => {
        clearTimeout(timer)
        callerSignal?.removeEventListener("abort", onCallerAbort)
        reject(error)
      }
    )
  })
}

async function fetchWithIdle(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  sharedSignal?: AbortSignal | null
): Promise<{ response: Response; idle: AbortController }> {
  throwIfAborted(sharedSignal)
  const idle = new AbortController()
  const headerTimer = setTimeout(() => idle.abort(), IDLE_MS)
  try {
    const response = await fetchOriginal(input, {
      ...init,
      signal: mergeSignals(idle.signal, sharedSignal),
    })
    clearTimeout(headerTimer)
    return { response, idle }
  } catch (error) {
    clearTimeout(headerTimer)
    if (sharedSignal?.aborted) throw abortError(sharedSignal)
    throw error
  }
}

function fetchOriginal(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (!originalFetch) originalFetch = globalThis.fetch.bind(globalThis)
  return originalFetch(input, init)
}

function cancelBody(response: Response) {
  void response.body?.cancel().catch(() => {})
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500
}

function isExpiredStatus(status: number): boolean {
  return status === 403 || status === 404 || status === 410
}

function responseFromEntry(entry: CacheEntry): Response {
  const headers = new Headers()
  if (entry.contentType) headers.set("Content-Type", entry.contentType)
  if (entry.contentRange) headers.set("Content-Range", entry.contentRange)
  headers.set("Content-Length", String(entry.bytes.byteLength))
  return new Response(entry.bytes.slice(), {
    status: entry.status,
    statusText: entry.statusText,
    headers,
  })
}

function evictIfNeeded() {
  const now = Date.now()
  for (const [key, entry] of cache) {
    if (now - entry.savedAt > CACHE_TTL_MS) {
      cache.delete(key)
      cacheBytes -= entry.bytes.byteLength
    }
  }
  while (cacheBytes > CACHE_MAX_BYTES && cache.size > 0) {
    let oldestKey: string | null = null
    let oldestUsed = Infinity
    for (const [key, entry] of cache) {
      if (entry.lastUsed < oldestUsed) {
        oldestUsed = entry.lastUsed
        oldestKey = key
      }
    }
    if (!oldestKey) break
    const removed = cache.get(oldestKey)
    cache.delete(oldestKey)
    if (removed) cacheBytes -= removed.bytes.byteLength
  }
}

function readCache(key: string): CacheEntry | null {
  evictIfNeeded()
  const entry = cache.get(key)
  if (!entry) return null
  if (Date.now() - entry.savedAt > CACHE_TTL_MS) {
    cache.delete(key)
    cacheBytes -= entry.bytes.byteLength
    return null
  }
  entry.lastUsed = Date.now()
  cache.delete(key)
  cache.set(key, entry)
  return entry
}

function writeCache(key: string, entry: CacheEntry) {
  if (entry.bytes.byteLength > CACHE_MAX_BYTES) return
  const existing = cache.get(key)
  if (existing) {
    cacheBytes -= existing.bytes.byteLength
    cache.delete(key)
  }
  cache.set(key, entry)
  cacheBytes += entry.bytes.byteLength
  evictIfNeeded()
}

function shouldCache(kind: PlaybackRequestKind, input: RequestInfo | URL, init?: RequestInit): boolean {
  if (kind === "manifest") return true
  if (kind !== "audio") return false
  const range = requestedRange(init, input)
  return range !== null && range.start < AUDIO_CACHE_BEFORE
}

function entryFromBytes(response: Response, bytes: Uint8Array): CacheEntry {
  const now = Date.now()
  return {
    bytes,
    status: response.status,
    statusText: response.statusText,
    contentType: response.headers.get("Content-Type"),
    contentRange: response.headers.get("Content-Range"),
    savedAt: now,
    lastUsed: now,
  }
}

async function loadMedia(
  kind: PlaybackRequestKind,
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  startedGeneration: number,
  sharedSignal?: AbortSignal | null
): Promise<CacheEntry | Response> {
  const range = requestedRange(init, input)
  let retryIndex = 0
  let spentOffline = 0
  const startedAt = Date.now()

  const budgetLeft = () => BUDGET_MS - (Date.now() - startedAt - spentOffline)

  while (true) {
    throwIfAborted(sharedSignal)
    if (isOffline()) {
      const offlineAt = Date.now()
      await waitForOnline(sharedSignal)
      spentOffline += Date.now() - offlineAt
    }

    try {
      const { response, idle } = await fetchWithIdle(input, init, sharedSignal)

      if (isExpiredStatus(response.status)) {
        cancelBody(response)
        if (startedGeneration === generation) expiredAsset = true
        throw Object.assign(new Error(`expired asset (${response.status})`), { expired: true })
      }

      if (isRetryableStatus(response.status)) {
        cancelBody(response)
        throw new Error(`retryable status ${response.status}`)
      }

      if (!response.ok && response.status !== 206) {
        cancelBody(response)
        throw Object.assign(new Error(`playback fetch failed (${response.status})`), { fatal: true })
      }

      const bytes = await readBodyWithIdle(response, idle, sharedSignal)
      if (response.status === 206 && range) {
        const expected = range.end - range.start + 1
        if (bytes.byteLength !== expected) throw new Error("short 206 body")
      }

      return entryFromBytes(response, bytes)
    } catch (error) {
      if (sharedSignal?.aborted) throw abortError(sharedSignal)
      if ((error as { expired?: boolean; fatal?: boolean } | undefined)?.expired) throw error
      if ((error as { fatal?: boolean } | undefined)?.fatal) throw error
      if (budgetLeft() <= 0) throw error
      if (isOffline()) {
        const offlineAt = Date.now()
        await waitForOnline(sharedSignal)
        spentOffline += Date.now() - offlineAt
        continue
      }
      const wait = Math.min(backoffMs(retryIndex), Math.max(budgetLeft(), 0))
      retryIndex += 1
      if (wait > 0) await delay(wait, sharedSignal)
      if (budgetLeft() <= 0) throw error
    }
  }
}

function requestBody(input: RequestInfo | URL, init?: RequestInit): BodyInit | null | undefined {
  if (init && "body" in init) return init.body
  return undefined
}

function infoShareKey(input: RequestInfo | URL, init?: RequestInit): string | null {
  if (init?.signal) return null
  const body = requestBody(input, init)
  if (typeof body !== "string") return null
  const headers = requestHeaders(input, init)
  const authorization = headers.get("Authorization") ?? ""
  const userToken = headers.get("X-Apple-Music-User-Token") ?? ""
  return `${requestUrl(input)}\n${body}\n${authorization}\n${userToken}`
}

function isNoStore(input: RequestInfo | URL, init?: RequestInit): boolean {
  if (init?.cache) return init.cache === "no-store"
  if (typeof Request !== "undefined" && input instanceof Request) return input.cache === "no-store"
  return false
}

function looksLikeXml(bytes: Uint8Array): boolean {
  return new TextDecoder().decode(bytes.subarray(0, 5)) === "<?xml"
}

function readCertificate(): CacheEntry | null {
  if (!certificate) return null
  if (Date.now() - certificate.savedAt > CERT_TTL_MS) {
    certificate = null
    return null
  }
  return certificate
}

function writeCertificate(entry: CacheEntry) {
  if (looksLikeXml(entry.bytes)) return
  certificate = entry
}

async function readResponseBytes(response: Response, signal?: AbortSignal | null): Promise<Uint8Array> {
  throwIfAborted(signal)
  if (!response.body) {
    const bytes = new Uint8Array(await response.arrayBuffer())
    throwIfAborted(signal)
    return bytes
  }

  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  const onAbort = () => {
    void reader.cancel().catch(() => {})
  }
  signal?.addEventListener("abort", onAbort, { once: true })
  try {
    while (true) {
      throwIfAborted(signal)
      const chunk = await reader.read()
      throwIfAborted(signal)
      if (chunk.done) break
      if (chunk.value && chunk.value.byteLength > 0) {
        chunks.push(chunk.value)
        total += chunk.value.byteLength
      }
    }
  } finally {
    signal?.removeEventListener("abort", onAbort)
    reader.releaseLock()
  }

  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.byteLength
  }
  return out
}

function bufferedResponse(response: Response, bytes: Uint8Array): Response {
  return responseFromEntry(entryFromBytes(response, bytes))
}

async function rememberCertificate(response: Response, signal?: AbortSignal | null): Promise<void> {
  if (!response.ok) return
  const bytes = await readResponseBytes(response.clone(), signal)
  writeCertificate(entryFromBytes(response, bytes))
}

async function fetchCertificate(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (isNoStore(input, init)) {
    const timeout = new AbortController()
    const timer = setTimeout(() => timeout.abort(), INFO_TIMEOUT_MS)
    try {
      const response = await fetchOriginal(input, {
        ...init,
        signal: mergeSignals(timeout.signal, init?.signal),
      })
      await rememberCertificate(response, mergeSignals(timeout.signal, init?.signal))
      return response
    } finally {
      clearTimeout(timer)
    }
  }

  const cached = readCertificate()
  if (cached) return responseFromEntry(cached)

  const response = await fetchInfo(input, init)
  if (!response.ok) return response
  const bytes = new Uint8Array(await response.arrayBuffer())
  const entry = entryFromBytes(response, bytes)
  writeCertificate(entry)
  return responseFromEntry(entry)
}

async function fetchSharedInfo(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const key = infoShareKey(input, init)
  if (!key) return fetchInfo(input, init)

  const existing = infoInflight.get(key)
  if (existing) return responseFromEntry(await existing)

  const pending = (async () => {
    const response = await fetchInfo(input, init)
    const bytes = new Uint8Array(await response.arrayBuffer())
    return entryFromBytes(response, bytes)
  })().finally(() => {
    if (infoInflight.get(key) === pending) infoInflight.delete(key)
  })
  infoInflight.set(key, pending)
  return responseFromEntry(await pending)
}

async function fetchInfo(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const callerSignal = init?.signal
  let lastError: unknown

  for (let attempt = 0; attempt < INFO_MAX_ATTEMPTS; attempt++) {
    throwIfAborted(callerSignal)
    const timeout = new AbortController()
    const timer = setTimeout(() => timeout.abort(), INFO_TIMEOUT_MS)
    const signal = mergeSignals(timeout.signal, callerSignal)
    try {
      const response = await fetchOriginal(input, {
        ...init,
        signal,
      })
      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`info status ${response.status}`)
        if (attempt === INFO_MAX_ATTEMPTS - 1) {
          const bytes = await readResponseBytes(response, signal)
          return bufferedResponse(response, bytes)
        }
        cancelBody(response)
      } else {
        const bytes = await readResponseBytes(response, signal)
        return bufferedResponse(response, bytes)
      }
    } catch (error) {
      if (callerSignal?.aborted) throw abortError(callerSignal)
      lastError = error
      if (attempt === INFO_MAX_ATTEMPTS - 1) throw error
    } finally {
      clearTimeout(timer)
    }
    await delay(INFO_RETRY_DELAYS_MS[attempt], callerSignal)
  }

  throw lastError
}

function hangForever(): Promise<Response> {
  return new Promise(() => {})
}

async function fetchMedia(
  kind: PlaybackRequestKind,
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const callerSignal = init?.signal
  throwIfAborted(callerSignal)
  const startedGeneration = generation
  const key = cacheKey(input, init)
  const cacheable = shouldCache(kind, input, init)

  if (cacheable) {
    const hit = readCache(key)
    if (hit) return responseFromEntry(hit)
  }

  const existing = inflight.get(key)
  let pending: Promise<CacheEntry | Response>
  if (existing) {
    existing.waiters += 1
    pending = existing.promise
  } else {
    const abort = new AbortController()
    const sharedInit: RequestInit = { ...init, signal: abort.signal }
    const slot: Inflight = {
      abort,
      waiters: 1,
      promise: (async () => {
        const result = await loadMedia(kind, input, sharedInit, startedGeneration, abort.signal)
        if (result instanceof Response) return result
        const audioFullBody = kind === "audio" && result.status === 200
        if (cacheable && !audioFullBody && (result.status === 206 || result.status === 200)) {
          writeCache(key, result)
        }
        return result
      })().finally(() => {
        if (inflight.get(key) === slot) inflight.delete(key)
      }),
    }
    inflight.set(key, slot)
    pending = slot.promise
  }

  try {
    const result = await waitWithSignal(pending, callerSignal, key)
    if (result instanceof Response) return result
    return responseFromEntry(result)
  } catch (error) {
    if (callerSignal?.aborted) throw error
    if (kind === "audio" && startedGeneration !== generation) return hangForever()
    throw error
  }
}

function waitWithSignal<T>(
  pending: Promise<T>,
  signal: AbortSignal | null | undefined,
  key: string | null
): Promise<T> {
  if (!signal) return pending
  if (signal.aborted) {
    releaseWaiter(key)
    return Promise.reject(abortError(signal))
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      releaseWaiter(key)
      reject(abortError(signal))
    }
    signal.addEventListener("abort", onAbort, { once: true })
    pending.then(
      (value) => {
        signal.removeEventListener("abort", onAbort)
        resolve(value)
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort)
        reject(error)
      }
    )
  })
}

function releaseWaiter(key: string | null) {
  if (!key) return
  const slot = inflight.get(key)
  if (!slot) return
  slot.waiters -= 1
  if (slot.waiters <= 0) {
    inflight.delete(key)
    slot.abort.abort()
  }
}

async function wrappedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const kind = classifyPlaybackRequest(input, init)
  if (!kind) return fetchOriginal(input, init)
  if (kind === "info") return fetchSharedInfo(input, init)
  if (kind === "certificate") return fetchCertificate(input, init)
  return fetchMedia(kind, input, init)
}

/** Wrap global fetch once so MusicKit media requests retry. */
export function installPlaybackFetch() {
  if (installed) return
  originalFetch = globalThis.fetch.bind(globalThis)
  const wrapped = wrappedFetch as typeof fetch
  globalThis.fetch = wrapped
  if (typeof window !== "undefined") window.fetch = wrapped
  installed = true
}

/** Mark a new playback generation so an old segment failure cannot stop the current song. */
export function beginPlayback() {
  generation += 1
}

/** True once after an expired audio/manifest URL; reading clears the flag. */
export function takeExpiredAsset(): boolean {
  const value = expiredAsset
  expiredAsset = false
  return value
}

/** Test helper: restore fetch and drop in-memory playback state. */
export function resetPlaybackFetchForTests() {
  if (originalFetch) {
    globalThis.fetch = originalFetch
    if (typeof window !== "undefined") window.fetch = originalFetch
  }
  installed = false
  originalFetch = null
  cache.clear()
  inflight.clear()
  infoInflight.clear()
  certificate = null
  cacheBytes = 0
  expiredAsset = false
  generation = 0
}
