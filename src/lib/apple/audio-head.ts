export type AudioHeadItem = {
  id?: string
  assets?: readonly { flavor?: string; URL?: string }[]
}

const FRESH_MS = 10 * 60_000
const MAX_WAITING = 30

export function audioHeadAssetURL(item: AudioHeadItem, bitrate: number): string | undefined {
  return item.assets?.find((asset) => {
    const match = asset.flavor?.match(/\d{1,2}:ctrp(\d{2,3})/i)
    return match && Number(match[1]) <= bitrate
  })?.URL
}

export function audioHeadURL(manifestURL: string, uri: string): string {
  const parts = manifestURL.split("/")
  parts[parts.length - 1] = uri
  return parts.join("/")
}

function byteRange(value: string): string | null {
  const match = value.match(/^(\d+)@(\d+)$/)
  if (!match) return null
  const length = Number(match[1])
  const start = Number(match[2])
  const end = start + length - 1
  if (length <= 0 || !Number.isSafeInteger(length) || !Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return null
  return `bytes=${start}-${end}`
}

export function parseAudioHead(manifest: string, manifestURL: string): { url: string; ranges: string[] } | null {
  const map = manifest.match(/^#EXT-X-MAP:([^\r\n]+)/m)?.[1]
  const uri = map?.match(/(?:^|,)URI="([^"]+)"/)?.[1]
  const init = map?.match(/(?:^|,)BYTERANGE="([^"]+)"/)?.[1]
  const first = manifest.match(/^#EXT-X-BYTERANGE:([^\r\n]+)/m)?.[1]
  if (!uri || !init || !first) return null
  const ranges = [byteRange(init), byteRange(first)]
  if (ranges.some((range) => range === null)) return null
  return { url: audioHeadURL(manifestURL, uri), ranges: ranges as string[] }
}

function available() {
  return typeof window !== "undefined" && !(window as Window & { WebKitMediaKeys?: unknown }).WebKitMediaKeys &&
    navigator.onLine !== false
}

export function createAudioHeadPrefetcher({
  request = (...args: Parameters<typeof fetch>) => fetch(...args),
  now = Date.now,
  isAvailable = available,
}: {
  request?: typeof fetch
  now?: () => number
  isAvailable?: () => boolean
} = {}) {
  type Job = { key: string; url: string; valid: () => boolean; done: () => void }
  const waiting: Job[] = []
  const pending = new Map<string, Promise<void>>()
  const recent = new Map<string, number>()
  let active = 0

  async function receive(job: Job) {
    try {
      if (!isAvailable() || !job.valid()) return
      const signal = AbortSignal.timeout(15_000)
      const manifest = await request(job.url, { priority: "low", signal })
      if (!manifest.ok) return
      const head = parseAudioHead(await manifest.text(), job.url)
      if (!head) return
      for (const range of head.ranges) {
        if (!isAvailable() || !job.valid()) return
        const response = await request(head.url, { headers: { Range: range }, priority: "low", signal })
        if (!response.ok) return
        await response.arrayBuffer()
      }
      if (isAvailable() && job.valid()) recent.set(job.key, now())
    } catch {
      // Speculation must never interrupt playback or reject into an event handler.
    }
  }

  function drain() {
    while (active < 2 && waiting.length > 0) {
      const job = waiting.pop()!
      if (!isAvailable() || !job.valid()) {
        pending.delete(job.key)
        job.done()
        continue
      }
      active++
      void receive(job).finally(() => {
        active--
        pending.delete(job.key)
        job.done()
        drain()
      })
    }
  }

  return (item: AudioHeadItem, bitrate: number, valid: () => boolean = () => true): Promise<void> => {
    if (!isAvailable() || !valid()) return Promise.resolve()
    const url = audioHeadAssetURL(item, bitrate)
    if (!url) return Promise.resolve()
    const key = url
    for (const [id, at] of recent) if (now() - at >= FRESH_MS) recent.delete(id)
    const underway = pending.get(key)
    if (underway) return underway
    if (recent.has(key)) return Promise.resolve()
    let done!: () => void
    const promise = new Promise<void>((resolve) => { done = resolve })
    pending.set(key, promise)
    waiting.push({ key, url, valid, done })
    if (waiting.length > MAX_WAITING) {
      const oldest = waiting.shift()!
      pending.delete(oldest.key)
      oldest.done()
    }
    drain()
    return promise
  }
}

export const prepareAudioHead = createAudioHeadPrefetcher()
