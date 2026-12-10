/**
 * 브라우저에서 Apple의 MusicKit JS(v3)를 불러와 준비해요.
 * 재생, Apple ID 로그인, 내 보관함 불러오기를 모두 이 인스턴스로 해요.
 * https://js-cdn.music.apple.com/musickit/v3/docs
 */

import type { PlayableTrack } from "@/lib/types"
import { STOREFRONT } from "./storefront"
import type { AmSong, AmStation } from "./types"

const SCRIPT_URL = "https://js-cdn.music.apple.com/musickit/v3/musickit.js"

type MusicKitEvent =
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

/** 재생 목록의 곡 하나. Apple Music API 곡과 같은 모양이에요 */
type MusicKitSong = {
  id: string
  type: AmSong["type"]
  attributes?: AmSong["attributes"]
}

/** 생방송 라디오를 틀면 곡 대신 스테이션 자체가 재생 항목이 돼요 */
type MusicKitLiveStation = {
  id: string
  type: "radioStation"
  attributes?: AmStation["attributes"]
}

export type MusicKitMediaItem = MusicKitSong | MusicKitLiveStation

/** playbackStateDidChange 이벤트의 state 값 중 '곡이 끝까지 재생됨' */
export const PLAYBACK_ENDED = 5
/** 소리가 나기 시작함 */
export const PLAYBACK_PLAYING = 2
/** 곡을 받는 중 (loading 1, waiting 8, stalled 9) */
export const PLAYBACK_LOADING: readonly number[] = [1, 8, 9]

/** 미리 준비해 둔 MusicKit 곡 객체 (lib/apple/prepare.ts). setQueue 에 그대로 넣어요 */
export type PreparedMediaItem = { readonly isPreparedToPlay?: boolean; readonly __brand?: "prepared" }

type SetQueueOptions =
  | { items: (MusicKitSong | PreparedMediaItem)[]; startWith: number | string; startPlaying: boolean }
  | { station: string; startPlaying: boolean }

export type MusicKitInstance = {
  isAuthorized: boolean
  /** authorize() 뒤에 생기는 사용자 토큰. 보관함 amp 프록시에 넣어요 */
  musicUserToken?: string
  /** 켜면 전체 곡 대신 30초 미리듣기만 틀어요 */
  previewOnly: boolean
  /** 음질 (kbps). 64 = 낮음, 256 = 높음 */
  bitrate: number
  isPlaying: boolean
  volume: number
  /** 0 끄기, 1 곡 섞기 */
  shuffleMode: number
  /** 0 끄기, 1 한 곡 반복, 2 전체 반복 */
  repeatMode: number
  currentPlaybackTime: number
  currentPlaybackDuration: number
  nowPlayingItem?: MusicKitMediaItem
  queue: {
    items: MusicKitMediaItem[]
    position: number
    length: number
    /** 문서에는 없지만 MusicKit이 playNext·playLater 안에서 쓰는 함수. 곡을 빼거나 옮길 때 써요 */
    splice(start: number, deleteCount: number, items?: MusicKitMediaItem[]): MusicKitMediaItem[]
  }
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
  /** 지금 곡 바로 다음에 넣어요 */
  playNext(options: { items: MusicKitSong[] }): Promise<unknown>
  /** 재생 목록 끝에 넣어요 */
  playLater(options: { items: MusicKitSong[] }): Promise<unknown>
  addEventListener(name: MusicKitEvent, fn: (event: unknown) => void): void
  removeEventListener(name: MusicKitEvent, fn: (event: unknown) => void): void
  api: {
    /** 담기·좋아요처럼 바꾸는 요청은 options.fetchOptions 에 method·body를 넣어요 */
    music<T>(
      path: string,
      query?: Record<string, string | number>,
      options?: { fetchOptions?: RequestInit }
    ): Promise<{ data: T }>
  }
}

/**
 * 화면용 곡을 MusicKit 재생 목록에 바로 넣을 수 있는 모양으로 바꿔요.
 * 아이디만 넘기면 MusicKit이 곡 정보를 Apple에 다시 물어보는데, 100곡이면 요청이 한꺼번에
 * 몰려 429(요청 과다)로 재생이 실패해요. 이미 가진 정보를 넘기면 추가 요청이 없어요.
 */
export function toQueueItem(track: PlayableTrack): MusicKitSong {
  const { playParams } = track
  return {
    id: playParams.id,
    type: playParams.isLibrary ? "library-songs" : "songs",
    attributes: {
      playParams,
      name: track.title,
      artistName: track.artistName,
      albumName: track.albumName,
      durationInMillis: track.durationSec * 1000,
      artwork: track.artwork ? { url: track.artwork } : undefined,
      previews: track.previewUrl ? [{ url: track.previewUrl }] : undefined,
    },
  }
}

type MusicKitGlobal = {
  configure(options: {
    developerToken: string
    app: { name: string; build: string }
    storefrontId?: string
    /** 재생 오류 때 MusicKit이 화면 전체를 막는 자체 창을 띄우지 않게 해요 */
    suppressErrorDialog?: boolean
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

/** MusicKit.PlaybackBitrate.HIGH (kbps). 웹 MusicKit 에서 가장 좋은 음질이에요 (무손실은 공식 앱만) */
const HIGH_BITRATE = 256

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
      // 끄지 않으면 연결이 잠깐 끊겼을 때 "Failed to fetch" 창이 화면을 막아서, 닫기 전에는 아무것도 못 눌러요.
      // 오류는 player-provider 가 mediaPlaybackError 로 받아 아래 알림으로 보여 줘요
      suppressErrorDialog: true,
    })
    const music = MusicKit.getInstance()
    // 늘 높은 음질(256kbps)로. MusicKit은 처음 켤 때 navigator.connection.downlink(인터넷 속도)를 보고 고르는데,
    // 값이 없으면(Mac 앱의 WebKit) 낮은 음질(64kbps)로 남아요. Windows 도 켤 때 속도가 낮게 잡히면 64kbps 가 돼요
    music.bitrate = HIGH_BITRATE
    // 로그인 전에는 미리듣기만 틀어요. 안 그러면 MusicKit이 로그인 안 한 사람의 지역을 미국으로 보고,
    // 위에서 정한 한국 스토어와 다르다며 재생을 막아요 (CONTENT_EQUIVALENT)
    const syncPreviewOnly = () => {
      music.previewOnly = !music.isAuthorized
    }
    syncPreviewOnly()
    music.addEventListener("authorizationStatusDidChange", syncPreviewOnly)
    return music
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
