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
  })

  it("mirrors the covers on both sides", () => {
    assert.equal(coverStyle(1).transform, place("0.6600", "-0.4200", "-58.00"))
    assert.equal(coverStyle(-1).transform, place("-0.6600", "-0.4200", "58.00"))
    assert.equal(coverStyle(1)["--dim"], "0.380")
    assert.equal(coverStyle(-1)["--dim"], "0.380")
  })

  it("moves a dragged cover part of the way", () => {
    assert.equal(coverStyle(0.5).transform, place("0.3300", "-0.2100", "-29.00"))
    assert.equal(coverStyle(0.5)["z-index"], "95")
  })

  it("stacks the covers further out closely without turning them more", () => {
    assert.equal(coverStyle(3).transform, place("1.0600", "-0.5000", "-58.00"))
    assert.equal(coverStyle(3)["z-index"], "70")
  })

  it("fades covers out before hiding them", () => {
    const shown = (offset: number) => [coverStyle(offset).opacity, coverStyle(offset).visibility]
    assert.deepEqual(shown(3.5), ["1", "visible"])
    assert.deepEqual(shown(-4), ["0", "visible"])
    assert.deepEqual(shown(4.6), ["0", "hidden"])
  })

  it("reflects only the covers near the middle", () => {
    assert.match(coverStyle(-2)["-webkit-box-reflect"], /^below 3px/)
    assert.equal(coverStyle(2.5)["-webkit-box-reflect"], "none")
  })

  it("stops dimming at 0.6", () => {
    assert.equal(coverStyle(8)["--dim"], "0.600")
  })
})
