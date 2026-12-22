export type QueueAddState = {
  /** MusicKit has a current item */
  hasNowPlayingItem: boolean
  queueLength: number
  /** The queue played through to its end (MusicKit playback state "completed") */
  queueFinished: boolean
  /** Playback failed and recovery gave up */
  broken: boolean
  /** Recovery is waiting to retry or is retrying */
  retrying: boolean
}

/**
 * Whether "Play Next" or "Play Later" should start the song as a new queue.
 * Without a current item MusicKit can still add to a queue that is there, so the queue is replaced
 * only when it is empty or has finished. A broken or retrying playback keeps its queue.
 */
export function shouldStartNewQueueOnAdd(state: QueueAddState): boolean {
  if (state.hasNowPlayingItem) return false
  if (state.queueLength === 0) return true
  if (state.broken || state.retrying) return false
  return state.queueFinished
}
