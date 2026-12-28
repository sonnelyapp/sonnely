import type { AmSong, AmStation } from "./types"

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
export type MusicKitSong = {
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
