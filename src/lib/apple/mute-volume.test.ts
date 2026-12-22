import assert from "node:assert/strict"
import { test } from "node:test"

import { rememberedAfterVolumeChange, toggleMuteVolume } from "./mute-volume"

test("muting remembers the volume and unmuting restores it", () => {
  const muted = toggleMuteVolume(0.3, null)
  assert.deepEqual(muted, { volume: 0, remembered: 0.3 })
  assert.deepEqual(toggleMuteVolume(muted.volume, muted.remembered), { volume: 0.3, remembered: null })
})

test("unmuting after the slider reached 0 returns to 80%", () => {
  const remembered = rememberedAfterVolumeChange(0, null)
  assert.equal(remembered, null)
  assert.equal(toggleMuteVolume(0, remembered).volume, 0.8)
})

test("dragging the slider to 0 after muting forgets the muted volume", () => {
  const muted = toggleMuteVolume(0.5, null)
  assert.equal(rememberedAfterVolumeChange(0, muted.remembered), null)
})

test("changing to a volume above 0 keeps the remembered volume", () => {
  assert.equal(rememberedAfterVolumeChange(0.2, 0.5), 0.5)
})
