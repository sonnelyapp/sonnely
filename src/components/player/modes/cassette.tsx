"use client"

import { useEffect, useId, useRef, useSyncExternalStore } from "react"

import { CoverArt } from "@/components/cover-art"
import { useT } from "@/lib/i18n/locale"
import type { Track } from "@/lib/types"
import { Controls, QueueList, TrackInfo } from "../now-playing-parts"
import { usePlayer } from "../player-provider"
import { useCoverColors } from "../use-cover-colors"
import type { ModeProps } from "./types"

/** 카세트: 테이프 두 릴이 돌고, 라벨에 곡 제목이 손글씨처럼 써져요 */
export function CassetteLayout({ track, playing, onNavigate }: ModeProps) {
  const t = useT().nowPlaying
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-8 overflow-y-auto px-6 pt-6 pb-10 md:flex-row md:justify-center md:gap-16 md:overflow-hidden md:px-14 md:pt-0 lg:gap-24">
      <Cassette track={track} playing={playing} />
      <div className="flex w-full max-w-sm flex-col gap-6">
        <TrackInfo track={track} onNavigate={onNavigate} />
        <Controls />
        <div className="hidden md:block">
          <p className="mb-2 text-xs font-bold text-muted-foreground">{t.upNext}</p>
          <QueueList limit={3} />
        </div>
      </div>
    </div>
  )
}

/** 카세트 그림 좌표 (viewBox 400×256, 실제 테이프 100×64mm 비율) */
const W = 400
const H = 256
const REEL_Y = 117
const REEL_LEFT_X = 140
const REEL_RIGHT_X = 260
/** 테이프 없이 심만 있을 때 / 한쪽에 다 감겼을 때 반지름 */
const HUB_R = 18
const FULL_R = 58
/** 테이프가 지나가는 빠르기 (그림 단위/초). 감긴 게 적은 릴이 더 빨리 돌아요 */
const TAPE_SPEED = 120

/** 재생한 비율만큼 왼쪽 릴에서 오른쪽 릴로 옮겨요. 테이프 넓이는 그대로라서 반지름은 제곱근으로 바뀌어요 */
function reelRadii(progress: number) {
  const area = FULL_R * FULL_R - HUB_R * HUB_R
  return [
    Math.sqrt(HUB_R * HUB_R + area * (1 - progress)),
    Math.sqrt(HUB_R * HUB_R + area * progress),
  ] as const
}

/**
 * 반투명 플라스틱 카세트. 가운데 창으로 두 릴이 보이고, 라벨에 곡 제목·가수를 적어 둬요.
 * 릴 회전은 requestAnimationFrame으로 ref만 바꾸고, 감긴 양은 재생 위치가 바뀔 때(1초마다) 다시 그려요.
 */
function Cassette({ track, playing }: { track: Track; playing: boolean }) {
  const { duration, position, station } = usePlayer()
  const colors = useCoverColors(track)
  const reduce = useReducedMotion()
  const live = station?.isLive === true

  // 감긴 양은 재생 위치(1초마다 바뀌어요)로 그려요. 길이를 모르면(라이브 라디오 등) 반반으로 둬요
  const progress = !live && duration > 0 ? Math.min(Math.max(position / duration, 0), 1) : 0.5
  const [left, right] = reelRadii(progress)

  // url(#...)에 쓸 수 있게 글자만 남겨요
  const id = `cassette${useId().replace(/[^a-zA-Z0-9]/g, "")}`
  const hubRefs = useRef<(SVGGElement | null)[]>([])
  const radii = useRef([left, right])
  const angles = useRef([0, 0])
  useEffect(() => {
    radii.current = [left, right]
  }, [left, right])

  // 재생 중에만 릴이 돌아요. 움직임 줄이기 설정이면 돌지 않아요
  useEffect(() => {
    if (!playing || reduce) return
    let frame = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      for (let i = 0; i < 2; i++) {
        angles.current[i] = (angles.current[i] + ((TAPE_SPEED / radii.current[i]) * dt * 180) / Math.PI) % 360
        const x = i === 0 ? REEL_LEFT_X : REEL_RIGHT_X
        hubRefs.current[i]?.setAttribute("transform", `rotate(${angles.current[i].toFixed(2)} ${x} ${REEL_Y})`)
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [playing, reduce])

  return (
    <div
      aria-hidden
      className="@container relative shrink-0 [--cs:min(86vw,22rem)] md:[--cs:min(40vw,62vh,30rem)]"
      style={{ width: "var(--cs)", aspectRatio: `${W} / ${H}` }}
    >
      {/* 몸체 뒤를 살짝 흐리게 해서 반투명 플라스틱처럼 보여요 */}
      <div className="absolute inset-0 rounded-[3.5%/5.5%] shadow-[0_30px_70px_rgb(0_0_0/0.55)] backdrop-blur-md" />
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full">
        <defs>
          <linearGradient id={`${id}shell`} x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0" stopColor="rgb(255 255 255 / 0.2)" />
            <stop offset="0.5" stopColor="rgb(255 255 255 / 0.08)" />
            <stop offset="1" stopColor="rgb(255 255 255 / 0.14)" />
          </linearGradient>
          <linearGradient id={`${id}window`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgb(20 18 22 / 0.55)" />
            <stop offset="1" stopColor="rgb(20 18 22 / 0.35)" />
          </linearGradient>
          <radialGradient id={`${id}pack`}>
            <stop offset="0.3" stopColor="#4a3328" />
            <stop offset="1" stopColor="#2a1c16" />
          </radialGradient>
          <clipPath id={`${id}clip`}>
            <rect x="84" y="88" width="232" height="58" rx="9" />
          </clipPath>
        </defs>

        {/* 몸체 */}
        <rect x="1.5" y="1.5" width={W - 3} height={H - 3} rx="14" fill={`url(#${id}shell)`} stroke="rgb(255 255 255 / 0.32)" strokeWidth="1.5" />
        <rect x="8" y="8" width={W - 16} height={H - 16} rx="10" fill="none" stroke="rgb(255 255 255 / 0.1)" />

        {/* 종이 라벨과 커버 색 띠 */}
        <rect x="20" y="16" width="360" height="162" rx="7" fill="#f2ede1" />
        <rect x="20" y="78" width="360" height="78" fill={colors.base} />
        <rect x="20" y="78" width="360" height="78" fill="rgb(0 0 0 / 0.08)" />
        <rect x="20" y="152" width="360" height="4" fill="rgb(255 255 255 / 0.25)" />
        {[48, 70].map((y) => (
          <line key={y} x1="34" y1={y} x2="300" y2={y} stroke="rgb(60 80 140 / 0.18)" strokeWidth="1" />
        ))}
        <line x1="34" y1="168" x2="366" y2="168" stroke="rgb(60 80 140 / 0.14)" strokeWidth="1" />

        {/* 가운데 창: 테이프 감긴 양이 보여요 */}
        <rect x="82" y="86" width="236" height="62" rx="10" fill="rgb(0 0 0 / 0.35)" />
        <rect x="84" y="88" width="232" height="58" rx="9" fill={`url(#${id}window)`} />
        <g clipPath={`url(#${id}clip)`}>
          {[REEL_LEFT_X, REEL_RIGHT_X].map((x, i) => (
            <circle
              key={x}
              cx={x}
              cy={REEL_Y}
              r={i === 0 ? left : right}
              fill={`url(#${id}pack)`}
              stroke="rgb(255 220 190 / 0.12)"
              strokeWidth="1"
            />
          ))}
          {/* 창 유리 반사 */}
          <path d="M 84 88 L 170 88 L 128 146 L 84 146 Z" fill="rgb(255 255 255 / 0.06)" />
        </g>
        {[REEL_LEFT_X, REEL_RIGHT_X].map((x, i) => (
          <g
            key={x}
            ref={(el) => {
              hubRefs.current[i] = el
            }}
          >
            <Hub x={x} />
          </g>
        ))}

        {/* 아래 사다리꼴: 테이프가 지나가는 구멍과 나사 */}
        <path d="M 66 254.5 L 86 192 Q 88 186 94 186 L 306 186 Q 312 186 314 192 L 334 254.5 Z" fill="rgb(255 255 255 / 0.07)" stroke="rgb(255 255 255 / 0.22)" strokeWidth="1.2" />
        <line x1="96" y1="246" x2="304" y2="246" stroke="#3a2820" strokeWidth="2.4" />
        {[108, 292].map((x) => (
          <circle key={x} cx={x} cy="230" r="7" fill="rgb(0 0 0 / 0.45)" stroke="rgb(255 255 255 / 0.18)" />
        ))}
        {[150, 250].map((x) => (
          <rect key={x} x={x - 9} y="238" width="18" height="12" rx="2" fill="rgb(0 0 0 / 0.4)" />
        ))}
        <rect x="186" y="236" width="28" height="15" rx="2" fill="rgb(0 0 0 / 0.4)" />
        {[
          [16, 16],
          [W - 16, 16],
          [16, H - 16],
          [W - 16, H - 16],
          [200, 210],
        ].map(([x, y]) => (
          <Screw key={`${x}-${y}`} x={x} y={y} />
        ))}
      </svg>

      {/* 라벨 글씨: 기존 글꼴을 기울이고 살짝 돌려 손글씨 느낌만 내요 */}
      <div className="absolute top-[8.5%] left-[8.5%] w-[66%] -rotate-[1.5deg] text-[#22306b] italic">
        <p className="truncate text-[6cqw] leading-[1.15] font-semibold tracking-tight">{track.title}</p>
        <p className="mt-[0.6cqw] truncate text-[4cqw] leading-[1.2] font-medium opacity-80">{track.artistName}</p>
      </div>
      {/* 라벨에 붙인 작은 커버 사진 */}
      <div className="absolute top-[5%] right-[6%] w-[14%] rotate-[4deg] bg-white p-[0.8%] shadow-[0_2px_6px_rgb(0_0_0/0.3)]">
        <CoverArt hue={track.coverHue} src={track.coverUrl} plain className="w-full rounded-none" />
      </div>
    </div>
  )
}

/** 릴 심: 하얀 고리 안쪽에 톱니 여섯 개 */
function Hub({ x }: { x: number }) {
  return (
    <>
      <circle cx={x} cy={REEL_Y} r="15" fill="#ece8e0" />
      <circle cx={x} cy={REEL_Y} r="9.5" fill="#1a1716" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <rect
          key={a}
          x={x - 1.8}
          y={REEL_Y - 9.5}
          width="3.6"
          height="4.2"
          fill="#ece8e0"
          transform={`rotate(${a} ${x} ${REEL_Y})`}
        />
      ))}
    </>
  )
}

/** 십자 나사 */
function Screw({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r="5.5" fill="rgb(40 40 44 / 0.7)" stroke="rgb(255 255 255 / 0.3)" strokeWidth="0.8" />
      <path d={`M ${x - 3} ${y} H ${x + 3} M ${x} ${y - 3} V ${y + 3}`} stroke="rgb(255 255 255 / 0.45)" strokeWidth="1" />
    </g>
  )
}

/** 움직임 줄이기 설정 (prefers-reduced-motion) */
function useReducedMotion() {
  return useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => false)
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

function readReducedMotion() {
  return window.matchMedia(REDUCED_MOTION).matches
}
