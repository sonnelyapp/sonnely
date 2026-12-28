import assert from "node:assert/strict"
import { it } from "node:test"

import { addDay, type Batch, createBuffer } from "./buffer"
import { canRecordListening } from "./config"
import { listeningSong } from "./recorder"

const song = { id: "a", title: "Track", artistName: "Artist", coverHue: 40 }
const midnight = new Date(2026, 0, 1).getTime()
const initial = { enabled: true, generation: 0 }

it("splits listening at local midnight including the exact boundary", async () => {
  const rows: Batch[] = []
  const buffer = createBuffer(async batch => { rows.push(batch) })
  buffer.configure(initial)
  buffer.add(midnight, 500, null)
  buffer.add(midnight + 300, 800, song)
  await buffer.flush()
  assert.deepEqual([...rows[0].days.values()], [
    { date: "2025-12-31", ms: 1000, songs: { a: 500 } },
    { date: "2026-01-01", ms: 300, songs: { a: 300 } },
  ])
  assert.deepEqual([...rows[0].songs.values()], [song])
})

it("starts on the configured local date even if a rounded sample overlaps the previous day", async () => {
  const rows: Batch[] = []
  const buffer = createBuffer(
    async batch => { rows.push(batch) },
    date => canRecordListening(date, "app.sonnely.app", "2026-01-01")
  )
  buffer.configure(initial)
  buffer.add(midnight - 500, 1000, song)
  await buffer.flush()
  assert.equal(rows.length, 0)
  buffer.add(midnight + 300, 1000, song)
  await buffer.flush()
  assert.deepEqual([...rows[0].days.values()], [{ date: "2026-01-01", ms: 300, songs: { a: 300 } }])
})

it("adds windows in either commit order without replacing earlier songs", () => {
  const date = "2026-01-01"
  const first = { date, ms: 20, songs: { a: 15 } }
  const second = { date, ms: 30, songs: { a: 10, b: 20 } }
  for (const [a, b] of [[first, second], [second, first]]) {
    const previous = { date, ms: 12, songs: { c: 12 } }
    assert.deepEqual(addDay(b, addDay(a, previous)), { date, ms: 62, songs: { a: 25, b: 20, c: 12 } })
  }
})

it("retries only the failed batch alongside new samples without double counting", async () => {
  let fail!: () => void
  let attempts = 0
  const saved: number[] = []
  const buffer = createBuffer(async batch => {
    if (++attempts === 1) await new Promise((_, reject) => { fail = () => reject(new Error("aborted")) })
    saved.push(batch.days.get("2026-01-01")!.songs.a)
  })
  buffer.configure(initial)
  buffer.add(midnight + 500, 500, song)
  const pending = buffer.flush()
  buffer.add(midnight + 800, 300, song)
  await buffer.flush()
  buffer.add(midnight + 900, 100, song)
  fail()
  await assert.rejects(pending)
  await Promise.all([buffer.flush(), buffer.flush()])
  assert.deepEqual(saved, [300, 600])
})

it("discards stale retries, unsaved time and disabled samples across clear and toggle", async () => {
  let attempts = 0
  const saved: number[] = []
  const buffer = createBuffer(async batch => {
    if (++attempts === 1) throw new Error("aborted")
    saved.push(batch.days.get("2026-01-01")!.ms)
  })
  buffer.configure(initial)
  buffer.add(midnight + 100, 100, song)
  const failed = buffer.flush()
  buffer.add(midnight + 200, 100, song)
  buffer.configure({ enabled: true, generation: 1 })
  await failed
  await buffer.flush()
  buffer.add(midnight + 300, 100, song)
  buffer.configure({ enabled: false, generation: 2 })
  buffer.configure(initial)
  buffer.add(midnight + 400, 100, song)
  await buffer.flush()
  buffer.configure({ enabled: true, generation: 3 })
  buffer.add(midnight + 450, 50, song)
  await buffer.flush()
  assert.deepEqual(saved, [50])
})

it("keeps live and unidentified station items out of the song list", () => {
  const station = { id: "s", name: "Radio", isLive: true, coverHue: 8 }
  const item = { id: "a", type: "songs" as const, attributes: { name: "Track", artistName: "Artist" } }
  assert.equal(listeningSong(item, null, station), null)
  assert.equal(listeningSong({ type: "radioStation", id: "s" }, null, station), null)
  assert.equal(listeningSong(undefined, null, { ...station, isLive: false }), null)
  assert.equal(listeningSong(item, null, { ...station, isLive: false })?.id, "a")
})
