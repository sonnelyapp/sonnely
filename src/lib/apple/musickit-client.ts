/**
 * 브라우저에서 Apple의 MusicKit JS(v3)를 불러와 준비해요.
 * 재생, Apple ID 로그인, 내 보관함 불러오기를 모두 이 인스턴스로 해요.
 * https://js-cdn.music.apple.com/musickit/v3/docs
 */

import { STOREFRONT } from "./storefront"
import type { AmSong } from "./types"

const SCRIPT_URL = "https://js-cdn.music.apple.com/musickit/v3/musickit.js"

export type MusicKitEvent =
  | "authorizationStatusDidChange"
  | "playbackStateDidChange"
  | "playbackTimeDidChange"
  | "playbackDurationDidChange"
  | "playbackVolumeDidChange"
  | "nowPlayingItemDidChange"
  | "queueItemsDidChange"
  | "queuePositionDidChange"
  | "shuffleModeDidChange"
  | "repeatModeDidChange"
  | "mediaPlaybackError"

/** 재생 목록의 곡 하나. attributes 는 Apple Music API 곡과 같은 모양이에요 */
export type MusicKitMediaItem = {
  id: string
  type: string
  attributes?: AmSong["attributes"]
  playbackDuration?: number
}

export type SetQueueOptions = {
  songs?: string[]
  album?: string
  playlist?: string
  startWith?: number
  startPlaying?: boolean
}

export type MusicKitInstance = {
  isAuthorized: boolean
  isPlaying: boolean
  storefrontId: string
  volume: number
  /** 0 끄기, 1 곡 섞기 */
  shuffleMode: number
  /** 0 끄기, 1 한 곡 반복, 2 전체 반복 */
  repeatMode: number
  currentPlaybackTime: number
  currentPlaybackDuration: number
  nowPlayingItem?: MusicKitMediaItem
  queue: { items: MusicKitMediaItem[]; position: number; length: number }
  authorize(): Promise<string>
  unauthorize(): Promise<void>
  setQueue(options: SetQueueOptions): Promise<unknown>
  play(): Promise<void>
  pause(): void
  stop(): void
  seekToTime(seconds: number): Promise<void>
  skipToNextItem(): Promise<void>
  skipToPreviousItem(): Promise<void>
  changeToMediaAtIndex(index: number): Promise<void>
  addEventListener(name: MusicKitEvent, fn: (event: unknown) => void): void
  removeEventListener(name: MusicKitEvent, fn: (event: unknown) => void): void
  api: {
    music<T>(path: string, query?: Record<string, string | number>): Promise<{ data: T }>
  }
}

type MusicKitGlobal = {
  configure(options: {
    developerToken: string
    app: { name: string; build: string }
    storefrontId?: string
  }): Promise<MusicKitInstance>
  getInstance(): MusicKitInstance
}

declare global {
  interface Window {
    MusicKit?: MusicKitGlobal
  }
}

/** 키가 없어서(가입 전) 쓸 수 없을 때 */
export class AppleMusicUnavailableError extends Error {}

function loadScript(): Promise<MusicKitGlobal> {
  if (window.MusicKit) return Promise.resolve(window.MusicKit)
  return new Promise((resolve, reject) => {
    const done = () => {
      if (window.MusicKit) resolve(window.MusicKit)
    }
    // 스크립트를 다 읽고 나면 document 에 musickitloaded 가 와요
    document.addEventListener("musickitloaded", done, { once: true })
    const script = document.createElement("script")
    script.src = SCRIPT_URL
    script.async = true
    script.onload = done
    script.onerror = () => reject(new Error("MusicKit 스크립트를 불러오지 못했어요"))
    document.head.appendChild(script)
  })
}

async function fetchToken(): Promise<string> {
  const res = await fetch("/api/apple-music/token")
  if (res.status === 503) throw new AppleMusicUnavailableError()
  if (!res.ok) throw new Error(`토큰을 받지 못했어요 (${res.status})`)
  const { token } = (await res.json()) as { token: string }
  return token
}

let pending: Promise<MusicKitInstance> | null = null

/** 한 번만 준비하고, 실패하면 다음에 다시 시도해요 */
export function loadMusicKit(): Promise<MusicKitInstance> {
  pending ??= (async () => {
    // 키가 없으면 Apple 스크립트를 받지 않아요
    const token = await fetchToken()
    const MusicKit = await loadScript()
    // 로그인 전에는 MusicKit이 미국 스토어를 써서 한국 차트 곡을 못 찾아요.
    // 화면에 보여주는 카탈로그와 같은 스토어로 맞춰요 (로그인하면 그 계정의 스토어를 써요)
    await MusicKit.configure({
      developerToken: token,
      app: { name: "Sonnely", build: "1.0.0" },
      storefrontId: STOREFRONT,
    })
    return MusicKit.getInstance()
  })().catch((error: unknown) => {
    pending = null
    throw error
  })
  return pending
}

/** 볼륨 (0~1). MusicKit은 속성에 값을 넣어서 바꿔요 */
export function setMusicVolume(music: MusicKitInstance, volume: number) {
  music.volume = volume
}

/** 셔플 켜기/끄기. 켜면 MusicKit이 남은 재생 목록 순서를 섞어요 */
export function setMusicShuffle(music: MusicKitInstance, on: boolean) {
  music.shuffleMode = on ? 1 : 0
}

/** 반복: 0 끄기, 1 한 곡, 2 전체 */
export function setMusicRepeat(music: MusicKitInstance, mode: 0 | 1 | 2) {
  music.repeatMode = mode
}
