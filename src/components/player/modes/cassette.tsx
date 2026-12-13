"use client"

import { PlaceholderLayout } from "./placeholder"
import type { ModeProps } from "./types"

/** 카세트: 테이프 두 릴이 돌고, 라벨에 곡 제목이 손글씨처럼 써져요 */
export function CassetteLayout(props: ModeProps) {
  return <PlaceholderLayout {...props} note="cassette (준비 중)" />
}
