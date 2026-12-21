"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { songToTrack, stationAsTrack } from "@/lib/apple/convert"
import { keepPlaybackConnectionsWarm } from "@/lib/apple/keep-warm"
import { createPlaybackClock } from "@/lib/apple/playback-clock"
import { prepareTrack, takePrepared } from "@/lib/apple/prepare"
import { isAppleAuthError } from "@/lib/apple/music-request"
import { findSimilarTracks } from "@/lib/apple/similar-tracks"
import {
  type MusicKitInstance,
  type MusicKitMediaItem,
  PLAYBACK_ENDED,
  PLAYBACK_LOADING,
  PLAYBACK_PLAYING,
  setMusicRepeat,
  setMusicShuffle,
  setMusicVolume,
  toQueueItem,
} from "@/lib/apple/musickit-client"
import { useT } from "@/lib/i18n/locale"
import { isPlayable, type PlayableTrack, type Station, type Track } from "@/lib/types"
import { autoplaySetting } from "./autoplay"
import {
  DEFAULT_PLAY_MODES,
  loadPlayModes,
  nextRepeat,
  type PlayModes,
  type RepeatMode,
  repeatFromMusicKit,
  repeatToMusicKit,
  savePlayModes,
} from "./play-modes"
import { DiscordPresenceContext, useDiscordPresence } from "./use-discord-presence"
import { useMediaSession } from "./use-media-session"

type PlayerContextValue = {
  current: Track | null
  /** 지금 재생 목록 (현재 곡 포함). 셔플하면 MusicKit이 섞은 순서예요 */
  queue: Track[]
  /** 재생 목록에서 지금 곡의 자리. 같은 곡이 두 번 있어도 헷갈리지 않게 아이디 대신 써요 */
  queueIndex: number
  /** 자동 재생으로 이어 붙인 곡의 아이디. 다음 곡 목록에서 "자동 재생" 줄을 보여 주려고 써요 */
  autoplayed: ReadonlySet<string>
  isPlaying: boolean
  /** 곡을 눌렀는데 아직 소리가 안 나는 중 (Apple에서 곡을 받는 중). 처음 트는 곡은 몇 초 걸려요 */
  loading: boolean
  position: number
  /**
   * 지금 재생 위치 (초, 소수점까지). position 은 MusicKit 정수 초라 가사처럼 매 프레임 읽는 곳에서 써요.
   * 부를 때마다 새로 재서 state 를 바꾸지 않아요 (lib/apple/playback-clock.ts)
   */
  readPlaybackTime: () => number
  /** 지금 곡 길이 (초). 미리듣기는 30초예요 */
  duration: number
  volume: number
  shuffle: boolean
  repeat: RepeatMode
  toggleShuffle: () => void
  /** 끄기 → 전체 반복 → 한 곡 반복 */
  cycleRepeat: () => void
  /** 재생 목록의 index 번째 곡으로 바로 넘어가요 (목록 순서는 그대로) */
  jumpTo: (index: number) => void
  /** 지금 곡 바로 다음에 넣어요. 아무것도 안 틀고 있으면 바로 틀어요 */
  playNext: (track: Track) => void
  /** 재생 목록 맨 끝에 넣어요. 아무것도 안 틀고 있으면 바로 틀어요 */
  playLater: (track: Track) => void
  /** 재생 목록에서 index 번째 곡을 빼요. 지금 곡과 이미 지나간 곡은 그대로 둬요 */
  removeFromQueue: (index: number) => void
  /** 재생 목록에서 from 번째 곡을 to 자리로 옮겨요. 지금 곡 뒤에서만 옮길 수 있어요 */
  moveInQueue: (from: number, to: number) => void
  /** 재생 막대 위에 잠깐 뜨는 한 줄 (재생할 수 없을 때, 보관함에 담았을 때 등) */
  notice: string | null
  notify: (message: string) => void
  dismissNotice: () => void
  /** 곡을 queue 순서대로 재생해요. 이미 재생 중인 곡이면 일시정지/재생을 전환해요 */
  /** position: 목록에서 누른 줄 번호. 같은 곡이 두 번 있을 때 누른 자리부터 틀려고 받아요 */
  play: (track: Track, queue?: Track[], position?: number) => void
  /** 곡 위에 마우스를 올렸을 때: 누르면 바로 나오게 미리 준비해요 (lib/apple/prepare.ts) */
  prepare: (track: Track) => void
  /** 라디오를 틀고 있으면 그 스테이션. 곡을 틀면 비워요 */
  station: Station | null
  /** 라디오 스테이션을 틀어요. 이미 그 스테이션이면 일시정지/재생을 전환해요 */
  playStation: (station: Station) => void
  toggle: () => void
  next: () => void
  prev: () => void
  seek: (sec: number) => void
  setVolume: (volume: number) => void
}

/** MusicKit이 소리를 내는 오디오 요소 (MusicKit 내부 이름) */
const MEDIA_ELEMENT_ID = "apple-music-player"

const PlayerContext = createContext<PlayerContextValue | null>(null)

const DEFAULT_VOLUME = 0.8
/** 처음 트는 곡은 Apple에서 받는 데 6초쯤 걸릴 때가 있어요 (2026-12-10 측정 2~7초). 넉넉히 기다려요 */
const START_TIMEOUT_MS = 20_000

/**
 * 페이지를 이동해도 끊기지 않는 전역 플레이어. 실제 재생은 Apple의 MusicKit이 하고,
 * 여기서는 그 상태를 화면에 맞게 옮겨 담아요.
 */
/**
 * MusicKit은 setQueue 한 번에 같은 곡이 두 번 있으면 하나를 빼 버려요 (2026-12-09 확인: [A, B, A] → [B, A]).
 * 끝에 이어 붙이는 playLater는 같은 곡도 받아 줘요. 그래서 같은 곡이 겹치지 않는 묶음으로 나눠요.
 */
function splitRepeats(queue: PlayableTrack[]): PlayableTrack[][] {
  const runs: PlayableTrack[][] = [[]]
  let seen = new Set<string>()
  for (const t of queue) {
    if (seen.has(t.playParams.id)) {
      runs.push([])
      seen = new Set()
    }
    runs[runs.length - 1].push(t)
    seen.add(t.playParams.id)
  }
  return runs
}

/** 목록 어디에든 같은 playParams.id 가 두 번 있으면 MusicKit setQueue 가 하나를 빼요 */
function queueHasRepeats(queue: PlayableTrack[]) {
  const seen = new Set<string>()
  for (const t of queue) {
    if (seen.has(t.playParams.id)) return true
    seen.add(t.playParams.id)
  }
  return false
}

/** 재생 목록을 MusicKit에 넘길 모양으로 바꿔요. 누른 곡을 미리 준비해 뒀으면 그걸 넣어 바로 틀어요 */
function withPrepared(queue: PlayableTrack[], index: number) {
  return queue.map((t, i) => (i === index && takePrepared(t)) || toQueueItem(t))
}

/** 첫 묶음은 setQueue로, 나머지는 playLater로 이어 붙이고, 누른 자리가 뒤쪽 묶음이면 거기로 옮겨 틀어요 */
async function setQueueWithRepeats(mk: MusicKitInstance, runs: PlayableTrack[][], index: number) {
  const [first, ...rest] = runs
  const startsInFirst = index < first.length
  await mk.setQueue({
    items: first.map(toQueueItem),
    startWith: startsInFirst ? first[index].playParams.id : 0,
    startPlaying: startsInFirst,
  })
  for (const run of rest) await mk.playLater({ items: run.map(toQueueItem) })
  if (!startsInFirst) {
    await mk.changeToMediaAtIndex(index)
    await mk.play()
  }
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { status, music, reportAuthError } = useAppleMusic()
  const notices = useT().notices
  // 재생 오류 리스너 안에서 최신 함수·문구를 부르려고 들고 있어요
  const reportAuthErrorRef = useRef(reportAuthError)
  const noticesRef = useRef(notices)
  useEffect(() => {
    reportAuthErrorRef.current = reportAuthError
    noticesRef.current = notices
  })
  const [queue, setQueue] = useState<Track[]>([])
  const [queueIndex, setQueueIndex] = useState(-1)
  const [current, setCurrent] = useState<Track | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  /**
   * 곡을 눌러서 소리가 날 때까지 true. MusicKit 은 목록을 바꾸는 중에 '멈춤' 상태를 잠깐 보내서,
   * 그 상태만 보고는 불러오는 중인지 알 수 없어요. 그래서 누른 순간부터 재생이 시작될 때까지 따로 기억해요.
   */
  const startingRef = useRef(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(DEFAULT_VOLUME)
  const [notice, setNotice] = useState<string | null>(null)
  const [modes, setModes] = useState<PlayModes>(DEFAULT_PLAY_MODES)
  const [station, setStation] = useState<Station | null>(null)
  /** MusicKit 이벤트에서 지금 스테이션을 읽으려고 같이 들고 있어요 */
  const stationRef = useRef<Station | null>(null)
  /** 지금 재생 목록의 곡들 (MusicKit 아이디 → 화면용 곡). 커버·앨범 정보를 그대로 쓰려고 들고 있어요 */
  const knownRef = useRef(new Map<string, Track>())
  const autoplay = autoplaySetting.useValue()
  const [autoplayed, setAutoplayed] = useState<ReadonlySet<string>>(() => new Set())
  /** 같은 목록·같은 마지막 곡으로 비슷한 곡을 두 번 찾지 않게 기억해요 */
  const autoplayKeyRef = useRef<string | null>(null)

  /** 오류 없이 끝내 안 나오는 곡이 있어도 버튼이 계속 막히지 않게, 이만큼 지나면 불러오는 중을 풀어요 */
  const startTimerRef = useRef<number | undefined>(undefined)
  const startLoading = () => {
    startingRef.current = true
    setLoading(true)
    window.clearTimeout(startTimerRef.current)
    startTimerRef.current = window.setTimeout(() => {
      if (!startingRef.current) return
      startingRef.current = false
      setLoading(false)
    }, START_TIMEOUT_MS)
  }
  const stopLoading = () => {
    startingRef.current = false
    setLoading(false)
  }

  /** MusicKit이 보관함/카탈로그 아이디 중 아무거나 줘도 같은 곡을 찾게 기억해요 */
  const rememberTrack = (map: Map<string, Track>, t: PlayableTrack) => {
    map.set(t.playParams.id, t)
    if (t.playParams.catalogId) map.set(t.playParams.catalogId, t)
    map.set(t.id, t)
    if (t.libraryId) map.set(t.libraryId, t)
  }

  useEffect(() => {
    if (!music) return
    const toTrack = (item: MusicKitMediaItem): Track | null => {
      if (item.type === "radioStation") return stationRef.current && stationAsTrack(stationRef.current)
      return knownRef.current.get(item.id) ?? songToTrack(item)
    }
    const syncItem = () => {
      const item = music.nowPlayingItem
      if (!item) return
      const track = toTrack(item)
      if (track) setCurrent(track)
      setPosition(0)
    }
    const syncQueue = () => {
      const items = music.queue.items
      // 목록을 갈아끼우는 동안 잠깐 비는 순간은 건너뛰어요
      if (items.length > 0) setQueue(items.flatMap((item) => toTrack(item) ?? []))
      setQueueIndex(music.queue.position)
    }
    const syncIndex = () => setQueueIndex(music.queue.position)
    const syncModes = () =>
      setModes({ shuffle: music.shuffleMode === 1, repeat: repeatFromMusicKit(music.repeatMode) })
    const onState = (event: unknown) => {
      setIsPlaying(music.isPlaying)
      const state = (event as { state?: number } | undefined)?.state
      if (state === PLAYBACK_PLAYING) {
        startingRef.current = false
        setLoading(false)
      } else if (state !== undefined && PLAYBACK_LOADING.includes(state)) {
        // 다음 곡으로 넘어가거나 끊겨서 다시 받는 중
        setLoading(true)
      } else if (!startingRef.current) {
        setLoading(false)
      }
    }
    // 미리듣기는 30초가 끝나도 MusicKit이 다음 곡으로 넘어가지 않고 멈춰요. 반복 설정에 맞춰 직접 다음 곡을 틀어요
    const onPreviewEnded = (event: unknown) => {
      if (!music.previewOnly || (event as { state?: number } | undefined)?.state !== PLAYBACK_ENDED) return
      const at = music.queue.position
      const last = music.queue.length - 1
      const target = music.repeatMode === 1 ? at : at < last ? at + 1 : music.repeatMode === 2 ? 0 : -1
      if (target >= 0) void music.changeToMediaAtIndex(target)
    }
    const onTime = () => setPosition(music.currentPlaybackTime)
    const onDuration = () => setDuration(music.currentPlaybackDuration)
    const onVolume = () => setVolumeState(music.volume)
    const onError = (event: unknown) => {
      console.error(event)
      startingRef.current = false
      setLoading(false)
      setNotice(noticesRef.current.failed)
      // 연결이 끊겨서 못 튼 거면 화면 위에 "연결이 끊겼어요"가 떠요
      if (isAppleAuthError(event)) reportAuthErrorRef.current()
    }
    const listeners = [
      ["nowPlayingItemDidChange", syncItem],
      ["queueItemsDidChange", syncQueue],
      ["queuePositionDidChange", syncIndex],
      ["shuffleModeDidChange", syncModes],
      ["repeatModeDidChange", syncModes],
      ["playbackStateDidChange", onState],
      ["playbackStateDidChange", onPreviewEnded],
      ["playbackTimeDidChange", onTime],
      ["playbackDurationDidChange", onDuration],
      ["playbackVolumeDidChange", onVolume],
      ["mediaPlaybackError", onError],
    ] as const
    for (const [name, fn] of listeners) music.addEventListener(name, fn)

    // Apple 재생 서버 연결을 살려 둬서 곡을 누르면 바로 나오게 해요 (lib/apple/keep-warm.ts)
    const stopKeepWarm = keepPlaybackConnectionsWarm(music)

    setMusicVolume(music, DEFAULT_VOLUME)
    // 저장해 둔 셔플·반복을 걸고, 화면 버튼도 MusicKit 값에 맞춰요
    const saved = loadPlayModes()
    setMusicShuffle(music, saved.shuffle)
    setMusicRepeat(music, repeatToMusicKit(saved.repeat))
    void Promise.resolve().then(syncModes)

    return () => {
      stopKeepWarm()
      for (const [name, fn] of listeners) music.removeEventListener(name, fn)
    }
  }, [music])

  /** MusicKit이 아직 없으면 왜 못 트는지 알려줘요 */
  const ready = useCallback((): MusicKitInstance | null => {
    if (music) return music
    setNotice(noticesRef.current[status === "ready" ? "error" : status])
    return null
  }, [music, status])

  const play = useCallback(
    (track: Track, list: Track[] = [track], position?: number) => {
      const mk = ready()
      if (!mk) return
      const playable = list.filter(isPlayable)
      const sameSong = (t: Track) =>
        t === track ||
        (t.playParams != null && t.playParams.id === track.playParams?.id) ||
        (track.playParams?.catalogId != null && t.playParams?.id === track.playParams.catalogId) ||
        (t.playParams?.catalogId != null && t.playParams.catalogId === track.playParams?.id) ||
        t.id === track.id
      // 누른 줄 번호가 있으면 그 자리를 먼저 써요. 아이디로만 찾으면 같은 곡이 두 번 있을 때 늘 첫 자리가 잡혀요.
      // 아이디로 찾을 때도 같은 객체뿐 아니라 playParams/카탈로그 아이디로 찾아요 (indexOf만 쓰면 -1→0이 되어 맨 앞 곡이 틀어져요)
      // 재생 목록에는 틀 수 있는 곡만 들어가서, 누른 줄 앞의 틀 수 있는 곡 수가 곧 자리예요
      const clicked = position !== undefined && list[position] != null && sameSong(list[position]) && isPlayable(track)
      let index = clicked ? list.slice(0, position).filter(isPlayable).length : playable.findIndex(sameSong)
      // 누른 곡이 목록에 여러 번일 때만 같은 자리 여부를 따져요 (멈춤/재생)
      const clickedRepeated = index >= 0 && playable.filter(sameSong).length > 1

      // 지금 곡을 다시 누르면 멈춤/재생. 같은 곡이 목록에 여러 번이면, 지금 틀고 있는 그 자리를 눌렀을 때만이에요
      const sameSpot = mk.queue.position === index && mk.queue.length === playable.length
      if (current?.id === track.id && startingRef.current) {
        // 아직 불러오는 중에 한 번 더 누른 거예요. 여기서 멈추면 소리가 나기도 전에 일시정지돼서 그냥 기다려요
        return
      }
      if (current?.id === track.id && mk.nowPlayingItem && (!clickedRepeated || sameSpot)) {
        if (mk.isPlaying) mk.pause()
        else void mk.play()
        return
      }
      if (!isPlayable(track)) {
        setNotice(noticesRef.current.unplayable)
        return
      }
      // 목록에 없으면 누른 곡만 재생해요
      const queue = index >= 0 ? playable : [track]
      if (index < 0) index = 0
      stationRef.current = null
      setStation(null)
      const known = new Map<string, Track>()
      for (const t of queue) rememberTrack(known, t)
      knownRef.current = known
      setAutoplayed(new Set())
      setQueue(queue)
      setQueueIndex(index)
      setCurrent(track)
      setPosition(0)
      setDuration(track.durationSec)
      setNotice(null)
      startLoading()
      // startWith는 숫자 인덱스보다 아이디가 안정적이에요 (MusicKit이 목록을 다시 잡을 때).
      // 같은 곡이 어디든 두 번 있으면 MusicKit이 하나를 빼서, 묶음으로 나눠 넣어요
      const loaded = queueHasRepeats(queue)
        ? setQueueWithRepeats(mk, splitRepeats(queue), index)
        : mk.setQueue({ items: withPrepared(queue, index), startWith: track.playParams.id, startPlaying: true })
      loaded.catch((error: unknown) => {
        console.error(error)
        stopLoading()
        setNotice(noticesRef.current.failed)
      })
    },
    [current, ready]
  )

  const prepare = useCallback(
    (track: Track) => {
      if (!music || !isPlayable(track)) return
      // 이미 틀고 있는 곡은 준비할 필요가 없어요
      if (current?.id === track.id) return
      prepareTrack(music, track)
    },
    [music, current]
  )

  const playStation = useCallback(
    (target: Station) => {
      const mk = ready()
      if (!mk) return
      if (station?.id === target.id && startingRef.current) return
      if (station?.id === target.id && mk.nowPlayingItem) {
        if (mk.isPlaying) mk.pause()
        else void mk.play()
        return
      }
      // 라디오는 미리듣기가 없어서 Apple ID를 연결해야 나와요
      if (!mk.isAuthorized) {
        setNotice(noticesRef.current.radioSignIn)
        return
      }
      stationRef.current = target
      knownRef.current = new Map()
      setAutoplayed(new Set())
      setStation(target)
      setQueue([])
      setQueueIndex(-1)
      // 첫 곡이 오기 전까지 스테이션을 보여줘요
      setCurrent(stationAsTrack(target))
      setPosition(0)
      setDuration(0)
      setNotice(null)
      startLoading()
      mk.setQueue({ station: target.id, startPlaying: true }).catch((error: unknown) => {
        console.error(error)
        stopLoading()
        setNotice(noticesRef.current.failed)
      })
    },
    [station, ready]
  )

  const toggle = useCallback(() => {
    // 불러오는 중에는 누른 걸 무시해요 (곧 소리가 나요). 멈추면 시작하자마자 일시정지가 돼요
    if (!music?.nowPlayingItem || startingRef.current) return
    if (music.isPlaying) music.pause()
    else void music.play()
  }, [music])

  /** 생방송은 넘기거나 되감을 수 없어요 */
  const live = station?.isLive === true

  const next = useCallback(() => {
    if (live) return
    void music?.skipToNextItem()
  }, [music, live])

  const prev = useCallback(() => {
    if (!music || live) return
    // 3초 이상 들었으면 처음으로, 아니면 이전 곡으로. 라디오는 이전 곡이 없어요
    if (station || music.currentPlaybackTime > 3 || music.queue.position <= 0) void music.seekToTime(0)
    else void music.skipToPreviousItem()
  }, [music, live, station])

  // 컴퓨터 앱 트레이 메뉴(재생·일시정지, 다음 곡, 이전 곡). 앱이 이 창에 sonnely:media 이벤트를 보내요 (desktop/src-tauri/src/tray.rs)
  useEffect(() => {
    const onMedia = (event: Event) => {
      const action = (event as CustomEvent<string>).detail
      if (action === "toggle") toggle()
      else if (action === "next") next()
      else if (action === "previous") prev()
    }
    window.addEventListener("sonnely:media", onMedia)
    return () => window.removeEventListener("sonnely:media", onMedia)
  }, [toggle, next, prev])

  const length = duration || current?.durationSec || 0

  const seek = useCallback(
    (sec: number) => {
      if (!music?.nowPlayingItem || live) return
      const clamped = Math.min(Math.max(sec, 0), length)
      setPosition(clamped)
      void music.seekToTime(clamped)
    },
    [music, length, live]
  )

  // 가사 시계: MusicKit 정수 초와 <audio> 시각을 같은 순간에 읽어 곡 안의 소수점 위치를 구해요
  const clockRef = useRef(createPlaybackClock())
  const readPlaybackTime = useCallback(() => {
    if (!music) return 0
    const el = document.getElementById(MEDIA_ELEMENT_ID)
    return clockRef.current({
      key: music.nowPlayingItem?.id ?? null,
      mediaTime: el instanceof HTMLMediaElement ? el.currentTime : null,
      roughTime: music.currentPlaybackTime,
    })
  }, [music])

  const setVolume = useCallback(
    (v: number) => {
      const clamped = Math.min(Math.max(v, 0), 1)
      setVolumeState(clamped)
      if (music) setMusicVolume(music, clamped)
    },
    [music]
  )

  const dismissNotice = useCallback(() => setNotice(null), [])

  const updateModes = useCallback(
    (next: PlayModes) => {
      setModes(next)
      savePlayModes(next)
      if (!music) return
      setMusicShuffle(music, next.shuffle)
      setMusicRepeat(music, repeatToMusicKit(next.repeat))
    },
    [music]
  )

  const toggleShuffle = useCallback(
    () => updateModes({ ...modes, shuffle: !modes.shuffle }),
    [modes, updateModes]
  )

  const cycleRepeat = useCallback(
    () => updateModes({ ...modes, repeat: nextRepeat(modes.repeat) }),
    [modes, updateModes]
  )

  const jumpTo = useCallback(
    (index: number) => {
      void music?.changeToMediaAtIndex(index)
    },
    [music]
  )

  const enqueue = useCallback(
    (track: Track, where: "next" | "later") => {
      const mk = ready()
      if (!mk) return
      if (!isPlayable(track)) {
        setNotice(noticesRef.current.unplayable)
        return
      }
      if (station) {
        setNotice(noticesRef.current.radioQueue)
        return
      }
      if (!mk.nowPlayingItem) {
        play(track)
        return
      }
      rememberTrack(knownRef.current, track)
      const options = { items: [toQueueItem(track)] }
      const added = where === "next" ? mk.playNext(options) : mk.playLater(options)
      added.then(
        () => setNotice(where === "next" ? noticesRef.current.playNext : noticesRef.current.playLater),
        (error: unknown) => {
          console.error(error)
          setNotice(noticesRef.current.failed)
        }
      )
    },
    [ready, station, play]
  )

  const playNext = useCallback((track: Track) => enqueue(track, "next"), [enqueue])
  const playLater = useCallback((track: Track) => enqueue(track, "later"), [enqueue])

  const removeFromQueue = useCallback(
    (index: number) => {
      if (!music || index <= music.queue.position) return
      music.queue.splice(index, 1)
    },
    [music]
  )

  const moveInQueue = useCallback(
    (from: number, to: number) => {
      if (!music) return
      const at = music.queue.position
      if (from === to || from <= at || to <= at) return
      const moved = music.queue.splice(from, 1)
      music.queue.splice(to, 0, moved)
    },
    [music]
  )

  // 자동 재생: 마지막 곡을 틀기 시작하면 비슷한 곡을 찾아 끝에 붙여요. 미리 붙여 둬야 곡이 끊기지 않고 넘어가요.
  // 라디오·반복 중에는 하지 않아요 (전체 반복은 처음으로 돌아가고, 한 곡 반복은 그 곡만 틀어요)
  useEffect(() => {
    if (!music || !autoplay || station || modes.repeat !== "off") return
    if (queueIndex < 0 || queueIndex !== queue.length - 1) return
    const seed = queue[queueIndex]
    const key = `${queue.length}:${seed.id}`
    if (autoplayKeyRef.current === key) return
    autoplayKeyRef.current = key
    const known = knownRef.current
    const length = music.queue.length
    const exclude = new Set(queue.flatMap((t) => (t.playParams?.catalogId ? [t.id, t.playParams.catalogId] : [t.id])))
    findSimilarTracks(music, seed, exclude)
      .then(async (tracks) => {
        // 찾는 동안 다른 목록을 틀었거나 직접 곡을 넣었으면 붙이지 않아요
        if (tracks.length === 0 || knownRef.current !== known || music.queue.length !== length) return
        for (const t of tracks) rememberTrack(known, t)
        setAutoplayed((prev) => new Set([...prev, ...tracks.map((t) => t.id)]))
        await music.playLater({ items: tracks.map(toQueueItem) })
      })
      .catch((error: unknown) => console.error(error))
  }, [music, autoplay, station, modes.repeat, queue, queueIndex])

  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), 4000)
    return () => window.clearTimeout(id)
  }, [notice])

  const discord = useDiscordPresence({ current, isPlaying, loading, position, duration: length, live })
  useMediaSession({
    current,
    isPlaying,
    position,
    duration: length,
    // 전체 반복이면 마지막 곡 다음에 처음 곡이 와요
    hasNext: station
      ? !live
      : queueIndex >= 0 &&
        (queueIndex < queue.length - 1 || (modes.repeat === "all" && queue.length > 1)),
    setPlaying: (playing) => {
      if (playing !== isPlaying) toggle()
    },
    next,
    prev,
    seek,
  })

  const value = useMemo<PlayerContextValue>(
    () => ({
      current,
      queue,
      queueIndex,
      autoplayed,
      isPlaying,
      loading,
      position,
      readPlaybackTime,
      duration: length,
      volume,
      shuffle: modes.shuffle,
      repeat: modes.repeat,
      toggleShuffle,
      cycleRepeat,
      jumpTo,
      playNext,
      playLater,
      removeFromQueue,
      moveInQueue,
      notice,
      notify: setNotice,
      dismissNotice,
      play,
      prepare,
      station,
      playStation,
      toggle,
      next,
      prev,
      seek,
      setVolume,
    }),
    [
      current,
      queue,
      queueIndex,
      autoplayed,
      isPlaying,
      loading,
      position,
      readPlaybackTime,
      length,
      volume,
      modes,
      toggleShuffle,
      cycleRepeat,
      jumpTo,
      playNext,
      playLater,
      removeFromQueue,
      moveInQueue,
      notice,
      dismissNotice,
      play,
      prepare,
      station,
      playStation,
      toggle,
      next,
      prev,
      seek,
      setVolume,
    ]
  )

  return (
    <PlayerContext.Provider value={value}>
      <DiscordPresenceContext value={discord}>{children}</DiscordPresenceContext>
    </PlayerContext.Provider>
  )
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error("usePlayer는 PlayerProvider 안에서만 쓸 수 있어요")
  return ctx
}
