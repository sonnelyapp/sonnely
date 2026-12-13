"use client"

import { PlaceholderLayout } from "./placeholder"
import type { ModeProps } from "./types"

/** 포스터: 곡 제목과 가수를 커버 색의 큰 글씨 포스터로 보여 줘요 */
export function PosterLayout(props: ModeProps) {
  return <PlaceholderLayout {...props} note="poster (준비 중)" />
}
