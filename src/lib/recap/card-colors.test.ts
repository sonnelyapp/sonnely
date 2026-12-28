import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { type CardTone, cardColors, contrast, hueColor, MIN_CONTRAST, mostVivid } from "./card-colors"

describe("contrast", () => {
  it("matches the WCAG reference values", () => {
    assert.equal(contrast("#000000", "#ffffff"), 21)
    assert.equal(contrast("#777777", "#777777"), 1)
    assert.ok(Math.abs(contrast("#767676", "#ffffff") - 4.54) < 0.01)
  })
})

describe("cardColors", () => {
  it("keeps both text colors readable for every cover color", () => {
    for (const tone of ["deep", "vivid", "bright"] satisfies CardTone[]) {
      for (let h = 0; h < 360; h += 10) {
        for (let s = 0; s <= 100; s += 20) {
          for (let l = 0; l <= 100; l += 10) {
            const colors = cardColors(`hsl(${h} ${s}% ${l}%)`, tone)
            const where = `${tone} hsl(${h} ${s}% ${l}%)`
            assert.ok(contrast(colors.background, colors.text) >= MIN_CONTRAST, `text on ${where}`)
            assert.ok(contrast(colors.background, colors.muted) >= MIN_CONTRAST, `muted on ${where}`)
          }
        }
      }
    }
  })

  it("leaves a color alone when it is already readable", () => {
    assert.equal(cardColors("hsl(6 92% 37%)", "vivid").background, "#b51908")
    assert.equal(cardColors("hsl(31 97% 49%)", "bright").background, "#f68104")
  })

  it("does not break on a color it cannot read", () => {
    assert.match(cardColors("oklch(0.6 0.1 20)", "deep").background, /^#[0-9a-f]{6}$/)
  })
})

describe("mostVivid", () => {
  it("prefers color over gray, black and white", () => {
    const red = "hsl(6 90% 40%)"
    assert.equal(mostVivid(["hsl(0 0% 50%)", "hsl(200 100% 97%)", red, "hsl(200 100% 3%)", "hsl(90 30% 50%)"]), red)
  })

  it("takes the color of a cover that could not be read", () => {
    assert.equal(mostVivid([hueColor(120)]), "hsl(120 60% 45%)")
  })
})
