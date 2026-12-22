"use client"

import { useEffect, useRef, useState } from "react"

import { loadMusicKit } from "@/lib/apple/musickit-client"
import { STOREFRONT } from "@/lib/apple/storefront"
import type { AmList, AmSong } from "@/lib/apple/types"
import { storedSetting } from "@/lib/stored-setting"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useReducedMotion } from "./use-reduced-motion"

/** 움직이는 앨범 커버 켜기/끄기 (기기에 저장, 기본은 꺼짐) */
const setting = storedSetting<boolean>("sonnely:motion-artwork", false, (raw) =>
  raw === "true" ? true : raw === "false" ? false : undefined
)
export const useMotionArtworkEnabled = setting.useValue
export const setMotionArtworkEnabled = setting.set

/** 앨범마다 한 번만 물어봐요. 영상이 없는 앨범도 null로 기억해요 */
const known = new Map<string, Promise<string | null>>()

function loadVideoUrl(albumId: string): Promise<string | null> {
  let pending = known.get(albumId)
  if (!pending) {
    pending = fetch(`/api/apple-music/motion-artwork/${albumId}`)
      .then(async (res) => (res.ok ? ((await res.json()) as { video: string | null }).video : null))
      .catch(() => null)
      // 서버가 잠깐 실패했을 수도 있어서, 없다는 답은 1분 뒤에 다시 물어볼 수 있게 지워요
      .then((video) => {
        if (video === null) setTimeout(() => known.delete(albumId), 60_000)
        return video
      })
    known.set(albumId, pending)
  }
  return pending
}

/**
 * 보관함(노래·보관함 앨범·내 플레이리스트)에서 튼 곡은 앨범 번호 없이 와요.
 * 그럴 땐 카탈로그 곡 번호로 앨범을 찾아요. 곡마다 한 번만 물어봐요.
 */
const albumOfSong = new Map<string, Promise<string | null>>()

function findAlbumId(songId: string): Promise<string | null> {
  let pending = albumOfSong.get(songId)
  if (!pending) {
    pending = loadMusicKit()
      .then((music) => music.api.music<AmList<AmSong>>(`/v1/catalog/${STOREFRONT}/songs/${songId}`))
      .then(({ data }) => data.data[0]?.relationships?.albums?.data[0]?.id ?? null)
      .catch(() => {
        albumOfSong.delete(songId)
        return null
      })
    albumOfSong.set(songId, pending)
  }
  return pending
}

const isCatalogId = (id: string | undefined): id is string => !!id && /^\d+$/.test(id)

/**
 * 커버 위에 덮는 움직이는 커버 영상 (소리 없이 반복).
 * 설정이 꺼져 있거나, 영상이 없거나, 움직임 줄이기를 켠 기기면 아무것도 안 그려서 아래 그림 커버가 그대로 보여요.
 * CoverArt의 children으로 넣어요.
 */
export function MotionArtwork({ track, className }: { track: Track; className?: string }) {
  const enabled = useMotionArtworkEnabled()
  const reduce = useReducedMotion()
  const [video, setVideo] = useState<{ owner: string; url: string } | null>(null)
  const albumId = isCatalogId(track.albumId) ? track.albumId : undefined
  const songId = isCatalogId(track.id) ? track.id : undefined
  // 앨범 번호를 알면 같은 앨범 다음 곡에서도 영상이 이어져요. 모르면 곡마다 따로 찾아요
  const owner = albumId ?? (songId && `song:${songId}`)

  useEffect(() => {
    if (!enabled || !owner || reduce) return
    let alive = true
    void (albumId ? Promise.resolve(albumId) : findAlbumId(songId!))
      .then((id) => (id ? loadVideoUrl(id) : null))
      .then((url) => {
        if (alive && url) setVideo({ owner, url })
      })
    return () => {
      alive = false
    }
  }, [enabled, owner, albumId, songId, reduce])

  // 곡이 바뀌면 앞 곡 영상은 바로 내려요
  if (!enabled || reduce || !video || video.owner !== owner) return null
  return <HlsVideo key={video.url} src={video.url} className={className} />
}

/**
 * HLS 영상. 첫 장면이 나오면 서서히 보여요.
 * 크롬은 HLS를 "maybe"라고 하면서도 Apple 커버 영상은 못 틀어요(오류 4). 그래서 hls.js(MSE)를 먼저 쓰고,
 * MSE가 없는 아이폰 사파리만 기본 재생기로 틀어요.
 */
function HlsVideo({ src, className }: { src: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let destroy: (() => void) | undefined
    let alive = true

    void import("hls.js").then(({ default: Hls }) => {
      if (!alive) return
      if (Hls.isSupported()) {
        // 커버는 화면에서 작게 보여서 가장 높은 화질까지는 안 받아요
        const hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 10 })
        hls.loadSource(src)
        hls.attachMedia(el)
        destroy = () => hls.destroy()
      } else if (el.canPlayType("application/vnd.apple.mpegurl")) {
        el.src = src
      }
    })

    // Pause decoding and downloads while the window is hidden
    const onVisibility = () => {
      if (document.visibilityState === "hidden") el.pause()
      else void el.play().catch(() => undefined)
    }
    document.addEventListener("visibilitychange", onVisibility)
    el.addEventListener("playing", onVisibility)

    return () => {
      alive = false
      document.removeEventListener("visibilitychange", onVisibility)
      el.removeEventListener("playing", onVisibility)
      destroy?.()
      el.pause()
      el.removeAttribute("src")
      el.load()
    }
  }, [src])

  return (
    <video
      ref={ref}
      muted
      loop
      autoPlay
      playsInline
      disablePictureInPicture
      aria-hidden
      onPlaying={() => setShown(true)}
      onError={() => setShown(false)}
      className={cn(
        "absolute inset-0 size-full object-cover transition-opacity duration-700",
        shown ? "opacity-100" : "opacity-0",
        className
      )}
    />
  )
}
