import { addDay, type Batch } from "./buffer"
import type { ListeningDay, ListeningSong } from "./types"

export type Recording = { enabled: boolean; generation: number }
const initial: Recording = { enabled: true, generation: 0 }
const name = "sonnely:listening"
let connection: Promise<IDBDatabase> | undefined

function database() {
  if (!connection) {
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name, 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore("days", { keyPath: "date" })
        request.result.createObjectStore("songs", { keyPath: "id" })
        request.result.createObjectStore("settings")
      }
      let blocked = false
      request.onblocked = () => {
        blocked = true
        reject(new Error("Listening database blocked"))
      }
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        if (blocked) return db.close()
        db.onclose = db.onversionchange = () => {
          db.close()
          connection = undefined
        }
        resolve(db)
      }
    }).catch(error => {
      connection = undefined
      throw error
    })
  }
  return connection
}

async function transaction<T>(
  stores: string[],
  mode: IDBTransactionMode,
  run: (tx: IDBTransaction) => () => T
) {
  const db = await database()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(stores, mode)
    tx.onabort = () => reject(tx.error ?? new Error("Listening transaction aborted"))
    try {
      const result = run(tx)
      tx.oncomplete = () => resolve(result())
    } catch (error) {
      tx.abort()
      reject(error)
    }
  })
}

export function readRecording() {
  return transaction(["settings"], "readonly", tx => {
    const request = tx.objectStore("settings").get("recording")
    return (): Recording => request.result ?? initial
  })
}

export function readDays(year?: number) {
  return transaction(["days"], "readonly", tx => {
    const range = year == null ? undefined : IDBKeyRange.bound(`${year}-01-01`, `${year}-12-31`)
    const request = tx.objectStore("days").getAll(range)
    return (): ListeningDay[] => request.result
  })
}

export function readSongs(ids: string[]) {
  return transaction(["songs"], "readonly", tx => {
    const requests = ids.map(id => tx.objectStore("songs").get(id))
    return () => requests.map((request): ListeningSong | undefined => request.result)
  })
}

const stores = ["settings", "days", "songs"]

export function changeRecording(action: boolean | "clear") {
  return transaction(stores, "readwrite", tx => {
    const settings = tx.objectStore("settings")
    const request = settings.get("recording")
    let next: Recording
    request.onsuccess = () => {
      const current: Recording = request.result ?? initial
      if (action === "clear") {
        tx.objectStore("days").clear()
        tx.objectStore("songs").clear()
      }
      next = {
        enabled: action === "clear" ? current.enabled : action,
        generation: current.generation + 1,
      }
      settings.put(next, "recording")
    }
    return () => next
  })
}

export function saveBatch(batch: Batch, generation: number) {
  return transaction(stores, "readwrite", tx => {
    const request = tx.objectStore("settings").get("recording")
    let current: Recording
    request.onsuccess = () => {
      current = request.result ?? initial
      // A clear or toggle in another window invalidates even a delayed retry.
      if (!current.enabled || current.generation !== generation) return
      const days = tx.objectStore("days")
      for (const day of batch.days.values()) {
        const previous = days.get(day.date)
        previous.onsuccess = () => days.put(addDay(day, previous.result))
      }
      for (const song of batch.songs.values()) tx.objectStore("songs").put(song)
    }
    return () => current
  })
}
