import assert from "node:assert/strict"
import { test } from "node:test"

import type { Locale } from "@/lib/i18n/locale-script"
import { createPresenceSender, discordActivity, type Playback, presenceSync, shouldSendPresence } from "./discord-presence"

const now = 1_798_000_000_000
const current = {
  id: "123",
  title: "Jet",
  artistName: "f(x)",
  albumName: "Electric Shock",
  durationSec: 203,
  coverHue: 30,
  explicit: false,
  artwork: "https://example.org/{w}x{h}{c}.{f}",
  coverUrl: "https://example.org/cover.jpg",
  appleMusicUrl: "https://music.apple.com/song/123",
}
const song: Playback = { current, isPlaying: true, loading: false, position: 127.25, duration: 203, live: false }

test("maps only public song metadata and calculates Unix millisecond timestamps", () => {
  assert.deepEqual(discordActivity(song, now, "ko"), {
    title: "Jet",
    artist: "f(x)",
    album: "Electric Shock",
    artworkUrl: "https://example.org/512x512bb.jpg",
    songUrl: current.appleMusicUrl,
    startedAt: now - 127250,
    endsAt: now + 75750,
    locale: "ko",
  })
})

test("falls back to the cover and omits the end for live or unknown durations", () => {
  const radio = { ...song, live: true, current: { ...current, artwork: undefined } }
  const activity = discordActivity(radio, now, "en")
  assert.ok(activity)
  assert.equal(activity.artworkUrl, current.coverUrl)
  assert.equal(activity.locale, "en")
  assert.equal("endsAt" in activity, false)
  assert.equal(discordActivity({ ...song, duration: Infinity }, now, "en")?.endsAt, undefined)
})

test("clears once on pause or no track and sends again on resume or a new song", () => {
  const previous = presenceSync(song, now)
  assert.equal(shouldSendPresence(undefined, previous, false), true)
  for (const idle of [{ ...song, isPlaying: false }, { ...song, current: null }]) {
    const next = presenceSync(idle, now)
    assert.equal(discordActivity(idle, now, "en"), null)
    assert.equal(shouldSendPresence(previous, next, false), true)
    assert.equal(shouldSendPresence(next, next, false), false)
    assert.equal(shouldSendPresence(next, previous, false), true)
  }
  const changed = presenceSync({ ...song, current: { ...current, id: "456" } }, now)
  assert.equal(shouldSendPresence(previous, changed, false), true)
})

test("ignores normal progress and sends only for seeks over two seconds in either direction", () => {
  const previous = presenceSync(song, now)
  const after = (delta: number) => presenceSync({ ...song, position: song.position + 30 + delta }, now + 30000)
  for (const delta of [0, -2, 2, 0.5]) {
    assert.equal(shouldSendPresence(previous, after(delta), false), false)
  }
  for (const delta of [-2.001, 2.001]) {
    assert.equal(shouldSendPresence(previous, after(delta), false), true)
  }
  assert.equal(shouldSendPresence(previous, after(-30), true), false)
})

test("resends when the end appears, disappears or changes by more than two seconds", () => {
  const previous = presenceSync(song, now)
  const duration = (seconds: number) => presenceSync({ ...song, duration: seconds }, now)
  assert.equal(shouldSendPresence(previous, duration(205), false), false)
  assert.equal(shouldSendPresence(previous, duration(205.001), false), true)
  assert.equal(shouldSendPresence(previous, duration(200), false), true)
  assert.equal(shouldSendPresence(previous, duration(0), false), true)
  assert.equal(shouldSendPresence(duration(0), previous, false), true)
  assert.equal(shouldSendPresence(previous, presenceSync({ ...song, live: true }, now), true), true)
})

function recorder() {
  const calls: ReturnType<typeof discordActivity>[] = []
  const sender = createPresenceSender((activity) => calls.push(activity))
  return {
    calls,
    update: (sample: Playback, locale: Locale = "ko") => sender.update(sample, locale),
    cancel: sender.cancel,
  }
}

test("resends the same song when the language changes so the button label follows it", (t) => {
  const clock = t.mock.timers
  clock.enable({ apis: ["setTimeout", "Date"], now })
  const { calls, update } = recorder()
  update(song, "ko")
  clock.tick(300)
  update({ ...song, position: song.position + 1 }, "en")
  clock.tick(300)
  assert.equal(calls.length, 2)
  assert.equal(calls[0]?.locale, "ko")
  assert.equal(calls[1]?.locale, "en")

  update({ ...song, position: song.position + 2 }, "en")
  clock.tick(1000)
  assert.equal(calls.length, 2)
})

test("keeps activity through loading, settles the new duration and clears once after a real pause", (t) => {
  const clock = t.mock.timers
  clock.enable({ apis: ["setTimeout", "Date"], now })
  const { calls, update } = recorder()
  update(song)
  clock.tick(300)
  update({ ...song, loading: true, isPlaying: false })
  clock.tick(1500)
  const next = { ...song, current: { ...current, id: "456", title: "Next", durationSec: 260 }, position: 0 }
  update(next)
  clock.tick(150)
  const corrected = { ...next, position: 0.15, duration: 260 }
  update(corrected)
  clock.tick(299)
  assert.equal(calls.length, 1)
  clock.tick(1)
  assert.deepEqual(calls, [discordActivity(song, now, "ko"), discordActivity(corrected, now + 1950, "ko")])
  assert.equal(calls[1]?.endsAt, now + 1800 + 260000)

  update({ ...corrected, isPlaying: false })
  clock.tick(999)
  assert.equal(calls.length, 2)
  clock.tick(1)
  update({ ...corrected, current: null })
  clock.tick(2000)
  assert.deepEqual(calls.slice(2), [null])
})

test("corrects an already sent duration and coalesces seeks without starving on progress ticks", (t) => {
  const clock = t.mock.timers
  clock.enable({ apis: ["setTimeout", "Date"], now })
  const { calls, update } = recorder()
  update(song)
  clock.tick(500)
  update({ ...song, position: song.position + 0.5, duration: 260 })
  clock.tick(300)
  assert.equal(calls[1]?.endsAt, now - 127250 + 260000)
  update({ ...song, position: 10, duration: 260 })
  clock.tick(150)
  update({ ...song, position: 20, duration: 260 })
  clock.tick(200)
  update({ ...song, position: 20.2, duration: 260 })
  assert.equal(calls.length, 2)
  clock.tick(100)
  assert.equal(calls.length, 3)
  assert.equal(calls[2]?.startedAt, now + 950 - 20000)
})

test("cancels transient pauses, interrupted loads and pending sends on teardown", (t) => {
  const clock = t.mock.timers
  clock.enable({ apis: ["setTimeout", "Date"], now })
  const { calls, update, cancel } = recorder()
  update(song)
  clock.tick(300)
  update({ ...song, current: null })
  clock.tick(900)
  update(song)
  clock.tick(300)
  update({ ...song, position: 60 })
  clock.tick(100)
  update({ ...song, loading: true })
  clock.tick(500)
  update({ ...song, isPlaying: false })
  clock.tick(200)
  cancel()
  clock.tick(1500)
  update({ ...song, position: 20 })
  cancel()
  clock.tick(500)
  assert.deepEqual(calls, [discordActivity(song, now, "ko")])
})
