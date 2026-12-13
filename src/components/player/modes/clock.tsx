"use client"

import { PlaceholderLayout } from "./placeholder"
import type { ModeProps } from "./types"

/** 시계: 큰 시계 옆에 작은 커버. 켜 두고 틀어 놓을 때 좋아요 */
export function ClockLayout(props: ModeProps) {
  return <PlaceholderLayout {...props} note="clock (준비 중)" />
}
