import { detectReadingLang, type ReadingScript } from "./language"
import type { ReadingRequest, ReadingResponse } from "./protocol"

export type ReadingWorker = {
  onmessage: ((event: MessageEvent<ReadingResponse>) => void) | null
  onerror: ((event: ErrorEvent) => void) | null
  onmessageerror: ((event: MessageEvent) => void) | null
  postMessage(request: ReadingRequest): void
  terminate(): void
}
type Pending = { resolve(value: (string | null)[]): void; reject(reason: unknown): void; cleanup(): void }

export function createReadingClient(factory: () => ReadingWorker, idleMs = 60_000) {
  let worker: ReadingWorker | undefined
  let idle: ReturnType<typeof setTimeout> | undefined
  let nextId = 0
  const pending = new Map<number, Pending>()

  function terminate() {
    clearTimeout(idle)
    idle = undefined
    worker?.terminate()
    worker = undefined
  }

  function idleWhenDone() {
    if (pending.size) return
    clearTimeout(idle)
    idle = setTimeout(terminate, idleMs)
  }

  function fail(error: unknown) {
    terminate()
    for (const request of pending.values()) {
      request.cleanup()
      request.reject(error)
    }
    pending.clear()
  }

  return function lyricReadings(
    lines: readonly string[], script: ReadingScript, signal?: AbortSignal,
  ): Promise<(string | null)[]> {
    if (signal?.aborted) return Promise.reject(signal.reason ?? new DOMException("Aborted", "AbortError"))
    const lang = detectReadingLang(lines)
    if (!lang || (lang === "en" && script === "latin")) return Promise.resolve(lines.map(() => null))
    return new Promise((resolve, reject) => {
      clearTimeout(idle)
      if (!worker) {
        try {
          const current = factory()
          worker = current
          current.onmessage = ({ data }) => {
            if (worker !== current) return
            if ("error" in data) {
              fail(new Error(data.error))
              return
            }
            const request = pending.get(data.id)
            if (!request) return
            pending.delete(data.id)
            request.cleanup()
            request.resolve(data.readings)
            idleWhenDone()
          }
          current.onerror = (event) => {
            if (worker === current) fail(new Error(event.message || "Reading worker failed"))
          }
          current.onmessageerror = () => {
            if (worker === current) fail(new Error("Invalid reading worker response"))
          }
        } catch (error) {
          reject(error)
          return
        }
      }
      const id = ++nextId
      const abort = () => {
        const request = pending.get(id)
        if (!request) return
        pending.delete(id)
        request.cleanup()
        reject(signal?.reason ?? new DOMException("Aborted", "AbortError"))
        if (!pending.size) terminate()
      }
      pending.set(id, { resolve, reject, cleanup: () => signal?.removeEventListener("abort", abort) })
      signal?.addEventListener("abort", abort, { once: true })
      try {
        worker.postMessage({ id, lines: [...lines], script })
      } catch (error) {
        fail(error)
      }
    })
  }
}
