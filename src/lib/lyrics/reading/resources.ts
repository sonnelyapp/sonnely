import { dictionaryPath } from "./assets"
import type { ReadingResources } from "./engine"
import type { Tokenizer } from "./japanese"
import type { PronouncingDictionary } from "./english"

export function createResources(): ReadingResources {
  let japanese: Promise<Tokenizer> | undefined
  let english: Promise<PronouncingDictionary> | undefined
  return {
    japanese() {
      if (!japanese) {
        japanese = (async () => {
          const controller = new AbortController()
          const timeout = setTimeout(() => controller.abort(), 30_000)
          try {
            const { TokenizerBuilder } = await import("@patdx/kuromoji")
            return await new TokenizerBuilder({
              loader: {
                async loadArrayBuffer(file) {
                  const response = await fetch(dictionaryPath + file, { signal: controller.signal })
                  if (!response.ok || !response.body) throw new Error(`Japanese dictionary unavailable (${response.status})`)
                  const buffer = await response.arrayBuffer()
                  const bytes = new Uint8Array(buffer)
                  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return buffer
                  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"))
                  return new Response(stream).arrayBuffer()
                },
              },
            }).build()
          } catch (error) {
            controller.abort()
            throw error
          } finally {
            clearTimeout(timeout)
          }
        })().catch((error) => {
          japanese = undefined
          throw error
        })
      }
      return japanese
    },
    english() {
      english ??= import("cmu-pronouncing-dictionary").then((module) => module.dictionary).catch((error) => {
        english = undefined
        throw error
      })
      return english
    },
  }
}
