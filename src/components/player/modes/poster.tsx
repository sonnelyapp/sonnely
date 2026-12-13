"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react"
import Link from "next/link"

import { CoverArt } from "@/components/cover-art"
import { albumHref, artistHref, formatDuration, releaseYear } from "@/lib/format"
import { type Lyrics, activeLineIndex } from "@/lib/lyrics/format"
import { cn } from "@/lib/utils"
import { useLyricsDelay } from "../lyrics-delay"
import { Controls } from "../now-playing-parts"
import { usePlayer } from "../player-provider"
import { useCoverColors } from "../use-cover-colors"
import type { ModeProps } from "./types"
import styles from "./poster.module.css"

const INK_DARK = "#111111"
const INK_LIGHT = "#fafafa"

/** 제목 글자 크기를 찾을 때 가장 작은 크기 (px) */
const MIN_TITLE_PX = 14

/** sRGB 0~255 → 밝기(상대 휘도) 0~1 */
function relativeLuminance(r: number, g: number, b: number): number {
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [f(0) * 255, f(8) * 255, f(4) * 255]
}

/** 커버 색(#hex, hsl, oklch)의 밝기. 모르는 모양이면 null */
function luminanceOf(color: string): number | null {
  const hex = /^#([0-9a-f]{6})$/i.exec(color.trim())
  if (hex) {
    const n = parseInt(hex[1], 16)
    return relativeLuminance((n >> 16) & 255, (n >> 8) & 255, n & 255)
  }
  const hsl = /^hsl\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/i.exec(color.trim())
  if (hsl) {
    return relativeLuminance(...hslToRgb(Number(hsl[1]), Number(hsl[2]) / 100, Number(hsl[3]) / 100))
  }
  const oklch = /^oklch\(\s*([\d.]+)(%?)/i.exec(color.trim())
  if (oklch) {
    // OKLab 밝기는 휘도의 세제곱근쯤이에요
    const l = Number(oklch[1]) / (oklch[2] ? 100 : 1)
    return l ** 3
  }
  return null
}

/** 바탕색과 대비가 더 큰 글자 색 (밝은 바탕이면 어두운 글자) */
function inkFor(background: string): string {
  const y = luminanceOf(background) ?? 0.1
  const onWhite = 1.05 / (y + 0.05)
  const onBlack = (y + 0.05) / 0.05
  return onBlack > onWhite ? INK_DARK : INK_LIGHT
}

/** 제목이 칸을 넘치지 않는 가장 큰 글자 크기를 찾아요 (긴 제목은 여러 줄로) */
function fitTitle(box: HTMLElement, text: HTMLElement) {
  const width = box.clientWidth
  const height = box.clientHeight
  if (width <= 0 || height <= 0) return
  const fits = (px: number) => {
    text.style.fontSize = `${px}px`
    return text.scrollWidth <= width + 1 && text.scrollHeight <= height + 1
  }
  const search = () => {
    let lo = MIN_TITLE_PX
    let hi = Math.max(MIN_TITLE_PX, Math.min(height, width))
    if (fits(hi)) return hi
    while (hi - lo > 0.5) {
      const mid = (lo + hi) / 2
      if (fits(mid)) lo = mid
      else hi = mid
    }
    return lo
  }
  // 띄어쓰기 없는 아주 긴 단어는 가장 작게 해도 넘치면 글자 사이에서 끊어요
  text.style.overflowWrap = "normal"
  let size = search()
  if (!fits(size)) {
    text.style.overflowWrap = "anywhere"
    size = search()
  }
  text.style.fontSize = `${Math.floor(size)}px`
}

/** 칸 크기·제목·글꼴이 바뀔 때마다 제목 크기를 다시 맞춰요 */
function useFitTitle(
  boxRef: RefObject<HTMLDivElement | null>,
  textRef: RefObject<HTMLHeadingElement | null>,
  key: string
) {
  useLayoutEffect(() => {
    const box = boxRef.current
    const text = textRef.current
    if (!box || !text) return
    let alive = true
    let frame = 0
    const run = () => {
      if (alive) fitTitle(box, text)
    }
    run()
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(run)
    })
    observer.observe(box)
    void document.fonts?.ready.then(run)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [boxRef, textRef, key])
}

/** 지금 부르는 가사 한 줄을 매 프레임 ref에 바로 써요 (React state는 안 바꿔요) */
function useLyricLine(
  lineRef: RefObject<HTMLParagraphElement | null>,
  lines: Lyrics["lines"],
  synced: boolean,
  readTime: () => number,
  roughPosition: number,
  playing: boolean,
  delay: number,
  trackKey: string
) {
  const paint = useRef(() => {})
  useLayoutEffect(() => {
    paint.current = () => {
      const el = lineRef.current
      if (!el) return
      const index = synced ? activeLineIndex(lines, readTime() - delay) : -1
      const line = index >= 0 ? lines[index] : undefined
      const text = line && !line.spacer ? line.text : ""
      if (el.textContent !== text) el.textContent = text
    }
  }, [lineRef, lines, synced, readTime, delay])

  useEffect(() => {
    if (!synced || !playing) return
    let alive = true
    let frame = 0
    const loop = () => {
      if (!alive) return
      paint.current()
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [synced, playing, lines, trackKey])

  // 멈춘 동안에는 위치를 옮기거나 싱크를 바꿀 때만 다시 그려요
  useEffect(() => {
    if (!synced || playing) return
    let alive = true
    const frame = requestAnimationFrame(() => {
      if (alive) paint.current()
    })
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [synced, playing, roughPosition, delay, lines, trackKey])
}

/** 포스터: 커버 대표색 바탕에 곡 제목을 화면 폭을 채우는 큰 글씨로 보여 줘요 */
export function PosterLayout({ track, lyrics: lyricsState, playing, onNavigate }: ModeProps) {
  const { station, position: roughPosition, readPlaybackTime, duration } = usePlayer()
  const delay = useLyricsDelay()
  const colors = useCoverColors(track)
  const boxRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const lineRef = useRef<HTMLParagraphElement>(null)

  const lyrics = lyricsState.lyrics
  const songLength = track.durationSec ?? 0
  const live = station?.isLive === true
  // 미리듣기는 곡 중간부터라 가사가 노래와 안 맞아요
  const preview = duration > 0 && songLength - duration > 5
  const synced = Boolean(lyrics?.synced) && !preview && !live
  const lines = useMemo(() => lyrics?.lines ?? [], [lyrics])

  const background = colors.palette[0] ?? colors.base
  const ink = inkFor(background)

  useFitTitle(boxRef, titleRef, `${track.id}:${track.title}`)
  useLyricLine(lineRef, lines, synced, readPlaybackTime, roughPosition, playing, delay, track.id)

  // 아래 작은 글씨 줄: 있는 값만
  const year = releaseYear(track.releaseDate)
  const facts = [
    track.albumName ? { key: "album", text: track.albumName, href: albumHref(track) } : null,
    year ? { key: "year", text: year } : null,
    !live && songLength > 0 ? { key: "length", text: formatDuration(songLength) } : null,
    track.trackNumber ? { key: "no", text: `#${String(track.trackNumber).padStart(2, "0")}` } : null,
  ].filter((f): f is { key: string; text: string; href?: string } => f !== null)

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:gap-5 md:px-8 md:pb-6",
        !playing && styles.still
      )}
    >
      <div className="@container flex min-h-0 flex-1 justify-center">
        <article
          className={cn(
            styles.sheet,
            "relative flex min-h-56 w-full max-w-6xl flex-col overflow-hidden rounded-2xl p-[clamp(1rem,4cqw,3rem)] shadow-2xl shadow-black/40"
          )}
          style={{ backgroundColor: background, color: ink }}
        >
          <div
            key={track.id}
            className={cn(styles.swap, "flex min-h-0 flex-1 flex-col gap-[clamp(0.75rem,2.5cqw,2rem)]")}
          >
            <div className="flex shrink-0 items-start justify-between gap-4">
              {/* 시간이 맞춰진 가사가 있을 때만 지금 줄을 작게 띄워요 */}
              {synced ? (
                <p
                  ref={lineRef}
                  aria-live="off"
                  className="line-clamp-2 max-w-[36ch] text-[clamp(0.8rem,1.6cqw,1.05rem)] leading-snug font-semibold opacity-80"
                />
              ) : (
                <span aria-hidden />
              )}
              <CoverArt
                hue={track.coverHue}
                src={track.coverUrl}
                className="size-[clamp(3.5rem,12cqw,8.5rem)] rounded-md shadow-lg shadow-black/25"
              />
            </div>

            <div ref={boxRef} className="relative min-h-0 flex-1">
              <h2
                ref={titleRef}
                className="absolute inset-x-0 bottom-0 leading-[0.95] font-black tracking-[-0.035em] text-balance break-keep"
                style={{ fontSize: MIN_TITLE_PX }}
              >
                <Link href={albumHref(track)} onClick={onNavigate} className="outline-offset-4">
                  {track.title}
                </Link>
              </h2>
            </div>

            <div
              className="flex shrink-0 flex-wrap items-baseline gap-x-[clamp(1rem,3cqw,2.5rem)] gap-y-1 border-t pt-[clamp(0.6rem,1.6cqw,1rem)] text-[clamp(0.75rem,1.5cqw,1rem)] font-semibold"
              style={{ borderColor: `color-mix(in srgb, ${ink} 35%, transparent)` }}
            >
              <Link
                href={artistHref(track)}
                onClick={onNavigate}
                className="min-w-0 truncate font-extrabold hover:underline"
              >
                {track.artistName}
              </Link>
              {facts.map((f) =>
                f.href ? (
                  <Link
                    key={f.key}
                    href={f.href}
                    onClick={onNavigate}
                    className="min-w-0 truncate opacity-80 hover:underline"
                  >
                    {f.text}
                  </Link>
                ) : (
                  <span key={f.key} className="opacity-80 tabular-nums">
                    {f.text}
                  </span>
                )
              )}
            </div>
          </div>
        </article>
      </div>

      <div className="mx-auto w-full max-w-sm shrink-0">
        <Controls />
      </div>
    </div>
  )
}
