import type { ReadingScript } from "./language"

export type ReadingRequest = { id: number; lines: readonly string[]; script: ReadingScript }
export type ReadingResponse = { id: number; readings: (string | null)[] } | { id: number; error: string }
