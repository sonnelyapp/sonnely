import assert from "node:assert/strict"
import { beforeEach, mock, test } from "node:test"

import { createPlaybackRecovery, isRetryablePlaybackError } from "./playback-recovery"

const dropped = { name: "MEDIA_PLAYBACK", reason: "MEDIA_PLAYBACK" }

beforeEach(() => {
  mock.timers.reset()
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 })
})

function setup(online = true) {
  const state = { online, restarts: [] as number[], gaveUp: [] as unknown[] }
  const recovery = createPlaybackRecovery({
    restart: (attempt) => state.restarts.push(attempt),
    onRetrying: () => {},
    onGiveUp: (error) => state.gaveUp.push(error),
    isOnline: () => state.online,
  })
  return { state, recovery }
}

test("only connection-like errors are retried", () => {
  assert.equal(isRetryablePlaybackError(dropped), true)
  assert.equal(isRetryablePlaybackError(new TypeError("Failed to fetch")), true)
  for (const name of ["DEVICE_LIMIT", "CONTENT_UNAVAILABLE", "SUBSCRIPTION_ERROR", "AUTHORIZATION_ERROR", "NotAllowedError"]) {
    assert.equal(isRetryablePlaybackError({ name }), false, name)
  }
})

test("one failure reported twice causes one restart", () => {
  const { state, recovery } = setup()
  recovery.failed(dropped)
  recovery.failed(new Error("rejected"))
  mock.timers.tick(20_000)
  assert.deepEqual(state.restarts, [1])
})

test("gives up once after three restarts", () => {
  const { state, recovery } = setup()
  for (let i = 0; i < 5; i++) {
    recovery.failed(dropped)
    mock.timers.tick(8_000)
  }
  assert.deepEqual(state.restarts, [1, 2, 3])
  assert.equal(state.gaveUp.length, 1)
})

test("permanent errors are not retried", () => {
  const { state, recovery } = setup()
  recovery.failed({ name: "DEVICE_LIMIT" })
  recovery.failed(new Error("rejected"))
  mock.timers.tick(20_000)
  assert.deepEqual(state.restarts, [])
  assert.equal(state.gaveUp.length, 1)
})

test("offline waits for the network instead of using up restarts", () => {
  const { state, recovery } = setup(false)
  recovery.failed(dropped)
  mock.timers.tick(60_000)
  assert.deepEqual(state.restarts, [])
  recovery.online()
  assert.deepEqual(state.restarts, [1])
})

test("offline too long gives up and a late network does not start music", () => {
  const { state, recovery } = setup(false)
  recovery.failed(dropped)
  mock.timers.tick(120_000)
  recovery.online()
  assert.deepEqual(state.restarts, [])
  assert.equal(state.gaveUp.length, 1)
})

test("reset cancels a waiting restart and allows new ones", () => {
  const { state, recovery } = setup()
  recovery.failed(dropped)
  recovery.reset()
  mock.timers.tick(20_000)
  assert.deepEqual(state.restarts, [])
  recovery.failed(dropped)
  mock.timers.tick(1_000)
  assert.deepEqual(state.restarts, [1])
})
