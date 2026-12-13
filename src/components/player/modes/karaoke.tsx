"use client"

import { PlaceholderLayout } from "./placeholder"
import type { ModeProps } from "./types"

/** 노래방: 화면 아래에 가사 두 줄을 크게 띄우고 부르는 단어가 차올라요 */
export function KaraokeLayout(props: ModeProps) {
  return <PlaceholderLayout {...props} note="karaoke (준비 중)" />
}
