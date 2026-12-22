import assert from "node:assert/strict"
import { test } from "node:test"
import { createRequire } from "node:module"
import { readFile } from "node:fs/promises"
import { dirname, resolve } from "node:path"
import { dictionaryPath } from "./assets"
import { createResources } from "./resources"

test("browser loader checks HTTP status, retries, decompresses gzip and shares initialization", async () => {
  const require = createRequire(import.meta.url)
  const dict = resolve(dirname(require.resolve("@patdx/kuromoji")), "../dict")
  const originalFetch = globalThis.fetch
  const requests: string[] = []
  let offline = true
  globalThis.fetch = async (input) => {
    const url = String(input)
    requests.push(url)
    assert.ok(url.startsWith(dictionaryPath))
    if (offline) return new Response(null, { status: 503 })
    const buffer = await readFile(resolve(dict, url.slice(dictionaryPath.length)))
    return new Response(buffer)
  }
  try {
    const resources = createResources()
    assert.equal(requests.length, 0)
    const first = resources.japanese()
    assert.equal(first, resources.japanese())
    await assert.rejects(first, /Japanese dictionary unavailable \(503\)/)
    offline = false
    const retry = resources.japanese()
    assert.notEqual(first, retry)
    assert.equal(retry, resources.japanese())
    const tokenizer = await retry
    assert.equal(tokenizer.tokenize("は")[0].pronunciation, "ワ")
    const afterLoading = requests.length
    assert.equal(await resources.japanese(), tokenizer)
    assert.equal(requests.length, afterLoading)
    const english = resources.english()
    assert.equal(english, resources.english())
    assert.equal((await english).love, "L AH1 V")
  } finally {
    globalThis.fetch = originalFetch
  }
})
