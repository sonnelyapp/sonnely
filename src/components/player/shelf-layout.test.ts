import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { coverStyle } from "./shelf-layout"

const place = (x: string, z: string, turn: string) =>
  `translateX(calc(var(--sz) * ${x})) translateZ(calc(var(--sz) * ${z})) rotateY(${turn}deg)`

describe("coverStyle", () => {
  it("puts the middle cover flat in front", () => {
    const style = coverStyle(0)
    assert.equal(style.transform, place("0.0000", "0.0000", "0.00"))
    assert.equal(style["z-index"], "100")
    assert.equal(style["--dim"], "0.000")
    assert.equal(style.opacity, "1.000")
  })

  it("mirrors the covers on both sides", () => {
    assert.equal(coverStyle(1).transform, place("0.9000", "-0.3600", "-52.00"))
    assert.equal(coverStyle(-1).transform, place("-0.9000", "-0.3600", "52.00"))
    assert.equal(coverStyle(1)["--dim"], "0.380")
    assert.equal(coverStyle(-1)["--dim"], "0.380")
  })

  it("moves a dragged cover part of the way", () => {
    assert.equal(coverStyle(0.5).transform, place("0.4500", "-0.1800", "-26.00"))
    assert.equal(coverStyle(0.5)["z-index"], "95")
  })

  it("stacks the covers further out by the far step", () => {
    assert.equal(coverStyle(3).transform, place("1.7000", "-0.4600", "-52.00"))
    assert.equal(coverStyle(3)["z-index"], "70")
  })

  it("fades covers out before hiding them", () => {
    const shown = (offset: number) => [coverStyle(offset).opacity, coverStyle(offset).visibility]
    assert.deepEqual(shown(4), ["1.000", "visible"])
    assert.deepEqual(shown(4.5), ["0.500", "visible"])
    assert.deepEqual(shown(-5), ["0.000", "visible"])
    assert.deepEqual(shown(5.6), ["0.000", "hidden"])
  })

  it("stops dimming at 0.72", () => {
    assert.equal(coverStyle(8)["--dim"], "0.720")
  })
})
