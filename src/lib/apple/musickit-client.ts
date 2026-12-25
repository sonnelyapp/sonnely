/**
 * 브라우저에서 Apple의 MusicKit JS(v3)를 불러와 준비해요.
 * 재생, Apple ID 로그인, 내 보관함 불러오기를 모두 이 인스턴스로 해요.
 * https://js-cdn.music.apple.com/musickit/v3/docs
 */

import type { PlayableTrack } from "@/lib/types"
import { type DeveloperTokenResponse, isRefreshDue, refreshTimeFor } from "./developer-token"
import { applyDeveloperToken } from "./musickit-token"
import { beginPlayback, installPlaybackFetch } from "./playback-fetch"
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
export const PLAYBACK_PAUSED = 3
/** 곡을 받는 중 (loading 1, waiting 8, stalled 9) */
export const PLAYBACK_LOADING: readonly number[] = [1, 8, 9]

/** 미리 준비해 둔 MusicKit 곡 객체 (lib/apple/prepare.ts). setQueue 에 그대로 넣어요 */
export type PreparedMediaItem = { readonly isPreparedToPlay?: boolean; readonly __brand?: "prepared" }

type SetQueueOptions =
  | { items: (MusicKitSong | PreparedMediaItem)[]; startWith: number | string; startPlaying: boolean }
  | { station: string; startPlaying: boolean }

export type MusicKitInstance = {
  /** 지금 쓰는 개발자 토큰 (읽기 전용). 바꾸는 건 lib/apple/musickit-token.ts */
  readonly developerToken: string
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

type FetchedToken = {
  token: string
  /** 이 기기 시계로 새로 받을 시각 (ms) */
  refreshAt: number
}

const TOKEN_TIMEOUT_MS = 10_000

async function fetchToken(): Promise<FetchedToken> {
  // 브라우저가 저장해 둔 (곧 만료될) 토큰을 받지 않게 늘 서버에 물어요
  const res = await fetch("/api/apple-music/token", {
    cache: "no-store",
    // Playback waits for this when the token is due, so it must not hang
    signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
  })
  if (res.status === 503) throw new AppleMusicUnavailableError()
  if (!res.ok) throw new Error(`토큰을 받지 못했어요 (${res.status})`)
  const { token, expiresIn } = (await res.json()) as DeveloperTokenResponse
  return { token, refreshAt: refreshTimeFor(Date.now(), expiresIn) }
}

/** 개발자 토큰을 새로 받을 시각 (이 기기 시계, ms) */
let tokenRefreshAt = 0
let tokenRefreshing: Promise<boolean> | null = null
/** 받기·넣기에 실패하면 이만큼 뒤에 다시 해요 */
const TOKEN_RETRY_MS = 60 * 1000
/** 타이머는 컴퓨터가 잠든 동안 멈춰서, 짧게 자주 시계를 보고 깨어날 때 이벤트도 봐요 */
const TOKEN_CHECK_MS = 30 * 1000

/**
 * 개발자 토큰(6시간)을 새로 받아 켜져 있는 MusicKit 에 넣어요. 재생은 멈추지 않아요.
 * force 가 아니면 새로 받을 때가 됐을 때만 받아요.
 * 지금 토큰이 쓸 만하거나 새 토큰을 넣었으면 true, 받지 못했거나 넣지 못했으면 false.
 */
export function refreshDeveloperToken(music: MusicKitInstance, options: { force?: boolean } = {}): Promise<boolean> {
  if (!options.force && !isRefreshDue(tokenRefreshAt, Date.now())) return Promise.resolve(true)
  tokenRefreshing ??= (async () => {
    try {
      const next = await fetchToken()
      const applied = await applyDeveloperToken(music, next.token)
      if (!applied) {
        console.warn("[musickit] 새 개발자 토큰을 MusicKit 에 넣지 못했어요")
        tokenRefreshAt = Date.now() + TOKEN_RETRY_MS
        return false
      }
      tokenRefreshAt = next.refreshAt
      return true
    } catch (error) {
      console.warn("[musickit] 개발자 토큰을 새로 받지 못했어요", error instanceof Error ? error.message : error)
      tokenRefreshAt = Date.now() + TOKEN_RETRY_MS
      return false
    } finally {
      tokenRefreshing = null
    }
  })()
  return tokenRefreshing
}

/** 곡을 틀거나 준비하는 MusicKit 함수들 */
const PLAYBACK_METHODS = [
  "setQueue",
  "play",
  "skipToNextItem",
  "skipToPreviousItem",
  "changeToMediaAtIndex",
  "playNext",
  "playLater",
] as const

type AnyFunction = (...args: unknown[]) => unknown

/** 새로 받을 때가 됐으면 받은 뒤에 부르고, 아니면 바로 불러요 (사용자 클릭 직후 재생 허용이 그대로 유지돼요) */
function afterFreshToken(music: MusicKitInstance, target: object, original: AnyFunction): AnyFunction {
  return (...args) => {
    if (!isRefreshDue(tokenRefreshAt, Date.now())) return original.apply(target, args)
    return refreshDeveloperToken(music).then(() => original.apply(target, args))
  }
}

/**
 * 잠자기에서 깨어나 바로 재생을 누르면, 토큰 확인보다 MusicKit 의 곡 준비가 먼저 갈 수 있어요.
 * 만료된 개발자 토큰으로 곡 준비가 AUTHORIZATION_ERROR 가 나면 MusicKit 이 스스로 사용자 로그인을 지워요.
 * 그래서 재생·곡 준비(마우스 올림 미리 준비 포함, lib/apple/prepare.ts) 앞에서 먼저 토큰을 확인해요.
 */
const GENERATION_METHODS = new Set([
  "setQueue",
  "changeToMediaAtIndex",
  "skipToNextItem",
  "skipToPreviousItem",
])

function refreshBeforePlayback(music: MusicKitInstance) {
  const instance = music as unknown as Record<string, unknown>
  for (const name of PLAYBACK_METHODS) {
    const original = instance[name]
    if (typeof original !== "function") continue
    const wrapped = afterFreshToken(music, music, original as AnyFunction)
    instance[name] = GENERATION_METHODS.has(name)
      ? (...args: unknown[]) => {
          beginPlayback()
          return wrapped(...args)
        }
      : wrapped
  }
  const services = instance._services as { mediaItemPlayback?: Record<string, unknown> } | undefined
  const playback = services?.mediaItemPlayback
  const prepareToPlay = playback?.prepareToPlay
  if (playback && typeof prepareToPlay === "function") {
    playback.prepareToPlay = afterFreshToken(music, playback, prepareToPlay as AnyFunction)
  }
}

/** 만료 전에 새 토큰을 받아요. 잠자기에서 깨어나 화면이 보이거나, 인터넷이 돌아오거나, 창을 누르면 바로 확인해요 */
function keepDeveloperTokenFresh(music: MusicKitInstance) {
  const check = () => {
    void refreshDeveloperToken(music)
  }
  window.setInterval(check, TOKEN_CHECK_MS)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") check()
  })
  window.addEventListener("online", check)
  window.addEventListener("focus", check)
  window.addEventListener("pageshow", check)
}

/** MusicKit.PlaybackBitrate.HIGH (kbps). 웹 MusicKit 에서 가장 좋은 음질이에요 (무손실은 공식 앱만) */
const HIGH_BITRATE = 256

let pending: Promise<MusicKitInstance> | null = null

/** 한 번만 준비하고, 실패하면 다음에 다시 시도해요 */
export function loadMusicKit(): Promise<MusicKitInstance> {
  pending ??= (async () => {
    // 키가 없으면 Apple 스크립트를 받지 않아요
    installPlaybackFetch()
    const { token, refreshAt } = await fetchToken()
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
    tokenRefreshAt = refreshAt
    keepDeveloperTokenFresh(music)
    refreshBeforePlayback(music)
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
