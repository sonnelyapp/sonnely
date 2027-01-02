"use client"

import { storedSetting } from "@/lib/stored-setting"

/** 지금 재생 중 화면의 모드. 화면 구성 자체가 달라요. 이름은 사전 nowPlaying.modes */
export const NOW_PLAYING_MODES = [
  { id: "classic" },
  { id: "cover" },
  { id: "words" },
  { id: "float" },
  { id: "messages" },
  { id: "immersive" },
  { id: "vinyl" },
  { id: "shelf" },
  { id: "lyrics" },
  { id: "clock" },
] as const

export type NowPlayingMode = (typeof NOW_PLAYING_MODES)[number]["id"]

const setting = storedSetting<NowPlayingMode>("sonnely:now-playing-mode", "classic", (raw) =>
  NOW_PLAYING_MODES.find((m) => m.id === raw)?.id
)

/** Black screens with nothing but lyrics */
export const isBlackMode = (mode: NowPlayingMode) => mode === "words" || mode === "float" || mode === "messages"

export const setNowPlayingMode = setting.set
export const useNowPlayingMode = setting.useValue
