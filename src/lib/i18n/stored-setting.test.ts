import assert from "node:assert/strict"
import { afterEach, test } from "node:test"

import { storedSetting } from "../stored-setting"

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window")

afterEach(() => {
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow)
  else Reflect.deleteProperty(globalThis, "window")
})

function installStorage(initial: Record<string, string>, failWrites = false) {
  const values = new Map(Object.entries(initial))
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => {
          if (failWrites) throw new Error("QuotaExceededError")
          values.set(key, value)
        },
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    },
  })
  return values
}

const parse = (raw: string) => (raw === "light" || raw === "dark" || raw === "system" ? raw : undefined)

test("keeps the chosen value for this visit when writing fails and an older value is stored", () => {
  installStorage({ "sonnely:theme": "light" }, true)
  const setting = storedSetting("sonnely:theme", "system", parse)
  setting.set("dark")
  assert.equal(setting.read(), "dark")
})

test("uses the default after the stored value is removed", () => {
  const values = installStorage({ "sonnely:theme": "light" })
  const setting = storedSetting("sonnely:theme", "system", parse)
  setting.set("dark")
  assert.equal(setting.read(), "dark")
  values.delete("sonnely:theme")
  assert.equal(setting.read(), "system")
})

test("falls back to the default when the stored value is invalid", () => {
  installStorage({ "sonnely:theme": "purple" })
  const setting = storedSetting("sonnely:theme", "system", parse)
  assert.equal(setting.read(), "system")
})
