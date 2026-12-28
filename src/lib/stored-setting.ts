import { useSyncExternalStore } from "react"

/**
 * 기기(브라우저 localStorage)에 저장하는 설정 하나.
 * 저장이 막힌 브라우저(시크릿 모드 등)에서는 이번 방문 동안만 기억하고, 다른 탭에서 바꾸면 따라 바뀌어요.
 * parse가 undefined를 주면 잘못 저장된 값으로 보고 기본값을 써요.
 */
export function storedSetting<T>(
  key: string,
  fallback: T,
  parse: (raw: string) => T | undefined,
  serialize: (value: T) => string = String
) {
  const listeners = new Set<() => void>()
  let memory: { value: T } | null = null
  // True when the latest choice could not be written, so reading must use the in-memory value.
  let unsaved = false
  // useSyncExternalStore는 같은 값이면 같은 참조를 받아야 해서, 마지막으로 읽은 결과를 기억해요
  let cached: { raw: string; value: T } | null = null

  function read(): T {
    let raw: string | null
    try {
      raw = window.localStorage.getItem(key)
    } catch {
      return memory ? memory.value : fallback
    }
    if (unsaved && memory) return memory.value
    if (raw === null) return fallback
    if (cached?.raw !== raw) cached = { raw, value: parse(raw) ?? fallback }
    return cached.value
  }

  function set(value: T) {
    memory = { value }
    try {
      window.localStorage.setItem(key, serialize(value))
      unsaved = false
    } catch {
      // 메모리에만 남아요
      unsaved = true
    }
    listeners.forEach((l) => l())
  }

  function subscribe(listener: () => void) {
    listeners.add(listener)
    const onStorage = (e: StorageEvent) => {
      // A null key means storage was cleared.
      if (e.key === key || e.key === null) {
        unsaved = false
        listener()
      }
    }
    window.addEventListener("storage", onStorage)
    return () => {
      listeners.delete(listener)
      window.removeEventListener("storage", onStorage)
    }
  }

  function useValue(): T {
    return useSyncExternalStore(subscribe, read, () => fallback)
  }

  return { read, set, useValue }
}

/** An on/off setting saved as "true" or "false" */
export function storedFlag(key: string, fallback: boolean) {
  return storedSetting<boolean>(key, fallback, (raw) => (raw === "true" ? true : raw === "false" ? false : undefined))
}
