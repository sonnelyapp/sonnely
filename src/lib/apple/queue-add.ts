export type QueueAddState = {
  /** MusicKit has a current item */
  hasNowPlayingItem: boolean
  queueLength: number
  /** Playback failed and recovery gave up */
  broken: boolean
  /** Recovery is waiting to retry or is retrying */
  retrying: boolean
}

/**
 * Whether "Play Next" or "Play Later" should start the song as a new queue.
 * MusicKit has no current item both after a failure and after the queue played to its end, and reports
 * the same playback state (4) for both. Only a broken or retrying playback keeps its queue.
 */
export function shouldStartNewQueueOnAdd(state: QueueAddState): boolean {
  if (state.hasNowPlayingItem) return false
  if (state.queueLength === 0) return true
  return !state.broken && !state.retrying
}
