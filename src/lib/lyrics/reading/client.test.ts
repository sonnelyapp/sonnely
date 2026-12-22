import assert from "node:assert/strict"
import { test } from "node:test"
import { setTimeout as delay } from "node:timers/promises"
import { createReadingClient, type ReadingWorker } from "./client"
import type { ReadingRequest, ReadingResponse } from "./protocol"

class FakeWorker implements ReadingWorker {
  onmessage: ReadingWorker["onmessage"] = null
  onerror: ReadingWorker["onerror"] = null
  onmessageerror: ReadingWorker["onmessageerror"] = null
  requests: ReadingRequest[] = []
  terminated = false
  postMessage(request: ReadingRequest) { this.requests.push(request) }
  terminate() { this.terminated = true }
  reply(data: ReadingResponse) { this.onmessage?.({ data } as MessageEvent<ReadingResponse>) }
}

test("client starts lazily, shares a worker, routes out-of-order responses and reclaims idle memory", async () => {
  const workers: FakeWorker[] = []
  const read = createReadingClient(() => {
    const worker = new FakeWorker()
    workers.push(worker)
    return worker
  }, 15)
  assert.equal(workers.length, 0)
  assert.deepEqual(await read(["you"], "latin"), [null])
  assert.deepEqual(await read(["안녕"], "hangul"), [null])
  assert.equal(workers.length, 0)
  const lines = ["love"]
  const first = read(lines, "hangul")
  lines[0] = "changed"
  const second = read(["you"], "hangul")
  assert.equal(workers.length, 1)
  const worker = workers[0]
  assert.deepEqual(worker.requests[0].lines, ["love"])
  worker.reply({ id: 2, readings: ["유"] })
  assert.deepEqual(await second, ["유"])
  await delay(25)
  assert.equal(worker.terminated, false)
  worker.reply({ id: 1, readings: ["러브"] })
  assert.deepEqual(await first, ["러브"])
  await delay(25)
  assert.equal(worker.terminated, true)
  const third = read(["you"], "hangul")
  workers[1].reply({ id: 3, readings: ["유"] })
  assert.deepEqual(await third, ["유"])
  await delay(25)
})

test("abort cleans up immediately, preserves another caller and discards stale replies", async () => {
  const workers: FakeWorker[] = []
  const read = createReadingClient(() => { const w = new FakeWorker(); workers.push(w); return w }, 5)
  const controller = new AbortController()
  const one = read(["you"], "hangul", controller.signal)
  const rejected = assert.rejects(one, { name: "AbortError" })
  const two = read(["love"], "hangul")
  controller.abort()
  await rejected
  assert.equal(workers[0].terminated, false)
  workers[0].reply({ id: 1, readings: ["ignored"] })
  workers[0].reply({ id: 2, readings: ["러브"] })
  assert.deepEqual(await two, ["러브"])
  await delay(15)
  const cancelled = new AbortController()
  cancelled.abort()
  await assert.rejects(read(["you"], "hangul", cancelled.signal), { name: "AbortError" })
  assert.equal(workers.length, 1)
})

test("aborting the last request terminates loading and the next request starts fresh", async () => {
  const worker = new FakeWorker()
  const controller = new AbortController()
  const read = createReadingClient(() => worker)
  const result = read(["かな"], "hangul", controller.signal)
  const rejected = assert.rejects(result, { name: "AbortError" })
  controller.abort()
  await rejected
  assert.equal(worker.terminated, true)
})

test("dictionary failure rejects all callers and retry gets a fresh worker", async () => {
  const workers: FakeWorker[] = []
  const read = createReadingClient(() => { const w = new FakeWorker(); workers.push(w); return w }, 5)
  const one = assert.rejects(read(["かな"], "hangul"), /Offline/)
  const two = assert.rejects(read(["かな"], "hangul"), /Offline/)
  workers[0].reply({ id: 1, error: "Offline" })
  await Promise.all([one, two])
  assert.equal(workers[0].terminated, true)
  const retry = read(["かな"], "hangul")
  assert.equal(workers.length, 2)
  workers[0].reply({ id: 3, error: "Stale error" })
  workers[1].reply({ id: 3, readings: ["카나"] })
  assert.deepEqual(await retry, ["카나"])
  await delay(15)
})

test("worker crashes, invalid messages and constructor errors reject cleanly", async () => {
  const worker = new FakeWorker()
  const read = createReadingClient(() => worker)
  const rejected = assert.rejects(read(["you"], "hangul"), /crash/)
  worker.onerror?.({ message: "crash" } as ErrorEvent)
  await rejected
  assert.equal(worker.terminated, true)
  const invalid = assert.rejects(read(["you"], "hangul"), /Invalid/)
  worker.onmessageerror?.({} as MessageEvent)
  await invalid
  await assert.rejects(createReadingClient(() => { throw new Error("No Worker") })(["you"], "hangul"), /No Worker/)
})
