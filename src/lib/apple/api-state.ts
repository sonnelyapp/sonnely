export type ApiState<T> =
  | { status: "loading" }
  /** Not connected to Apple Music, or the server has no Apple keys */
  | { status: "signed-out" }
  /** Connected, but Apple refuses the token: the user has to sign in again */
  | { status: "auth-expired" }
  | { status: "error"; retry: () => void }
  | { status: "done"; data: T }

/** What one load ended with, and what it was for */
export type LoadResult<T> = {
  key: string
  attempt: number
  /** Library version the load was for. Goes up with every change to the library */
  version: number
  account: string
  state: ApiState<T>
}

type Wanted = Omit<LoadResult<unknown>, "state">

/**
 * What a list shows right now. The cache comes first: another part of the page may have loaded a newer list
 * while this one was hidden. Until a new load ends the previous list stays, unless it is another account's.
 */
export function visibleState<T>(cached: T | undefined, result: LoadResult<T> | null, wanted: Wanted): ApiState<T> {
  if (cached !== undefined) return { status: "done", data: cached }
  const usable =
    result !== null &&
    result.key === wanted.key &&
    result.attempt === wanted.attempt &&
    result.account === wanted.account &&
    (result.state.status === "done" || result.version === wanted.version)
  return usable ? result.state : { status: "loading" }
}
