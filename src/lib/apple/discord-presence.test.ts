import assert from "node:assert/strict"
import { test } from "node:test"

import { discordActivity, type Playback, presenceSync, shouldSendPresence } from "./discord-presence"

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
const song: Playback = { current, isPlaying: true, position: 127.25, duration: 203, live: false }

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
