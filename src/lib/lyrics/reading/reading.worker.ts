import { readLines } from "./engine"
import type { ReadingRequest, ReadingResponse } from "./protocol"
import { createResources } from "./resources"

const resources = createResources()
const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<ReadingRequest>) => void) | null
  postMessage(message: ReadingResponse): void
}

scope.onmessage = async ({ data }) => {
  try {
    scope.postMessage({ id: data.id, readings: await readLines(data.lines, data.script, resources) })
  } catch (error) {
    scope.postMessage({ id: data.id, error: error instanceof Error ? error.message : "Reading dictionary unavailable" })
  }
}
