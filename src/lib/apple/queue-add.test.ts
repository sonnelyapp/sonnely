import assert from "node:assert/strict"
import { test } from "node:test"

import { shouldStartNewQueueOnAdd } from "./queue-add"

const stopped = {
  hasNowPlayingItem: false,
  queueLength: 54,
  queueFinished: false,
  broken: false,
  retrying: false,
}

test("adds to the current queue while something is playing", () => {
  assert.equal(shouldStartNewQueueOnAdd({ ...stopped, hasNowPlayingItem: true }), false)
})

test("keeps the queue when playback broke or is retrying without a current item", () => {
  assert.equal(shouldStartNewQueueOnAdd({ ...stopped, broken: true }), false)
  assert.equal(shouldStartNewQueueOnAdd({ ...stopped, retrying: true }), false)
  assert.equal(shouldStartNewQueueOnAdd({ ...stopped, queueFinished: true, broken: true }), false)
})

test("starts a new queue only when the queue is empty or has finished", () => {
  assert.equal(shouldStartNewQueueOnAdd({ ...stopped, queueLength: 0 }), true)
  assert.equal(shouldStartNewQueueOnAdd({ ...stopped, queueFinished: true }), true)
})

test("keeps a queue that still has songs and has not finished", () => {
  assert.equal(shouldStartNewQueueOnAdd(stopped), false)
})
