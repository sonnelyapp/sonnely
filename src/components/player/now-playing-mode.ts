"use client"

import { storedSetting } from "@/lib/stored-setting"

/** 지금 재생 중 화면의 모드. 화면 구성 자체가 달라요 */
export const NOW_PLAYING_MODES = [
  { id: "classic", label: "기본", description: "커버와 다음 곡 목록" },
  { id: "immersive", label: "몰입", description: "커버가 화면 전체를 채워요" },
  { id: "vinyl", label: "바이닐", description: "LP판이 돌아가요" },
  { id: "shelf", label: "진열대", description: "커버를 넘기면 그 곡이 나와요" },
  { id: "lyrics", label: "가사", description: "가사가 화면을 채워요" },
] as const

export type NowPlayingMode = (typeof NOW_PLAYING_MODES)[number]["id"]

const setting = storedSetting<NowPlayingMode>("sonnely:now-playing-mode", "classic", (raw) =>
  NOW_PLAYING_MODES.find((m) => m.id === raw)?.id
)

export const setNowPlayingMode = setting.set
export const useNowPlayingMode = setting.useValue
