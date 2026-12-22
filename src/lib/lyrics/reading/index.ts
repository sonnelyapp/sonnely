import { createReadingClient } from "./client"

export { detectReadingLang, type ReadingScript } from "./language"

/** One reading per input line, or null when a line needs none. Runs entirely in the browser. */
export const lyricReadings = createReadingClient(() =>
  new Worker(new URL("./reading.worker.ts", import.meta.url), { type: "module" }),
)
