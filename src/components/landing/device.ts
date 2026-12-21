"use client"

import { useSyncExternalStore } from "react"

import type { DesktopOs } from "@/lib/downloads"

/** Device type used to tailor the hero download note. */
export type Device = DesktopOs | "mobile" | "other"

function detectDevice(): Device {
  const ua = navigator.userAgent
  // iPad는 컴퓨터용 Safari처럼 "Macintosh"라고 알려서, 터치가 되는지로 한 번 더 봐요
  if (/Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "mobile"
  if (/Windows/.test(ua)) return "windows"
  if (/Macintosh|Mac OS X/.test(ua)) return "mac"
  // 크롬북(CrOS)도 Linux 라고 알려서 빼요
  if (/Linux/.test(ua) && !/CrOS/.test(ua)) return "linux"
  return "other"
}

const noSubscribe = () => () => {}

/** 지금 쓰는 기기. 서버에서 만들 때는 모르니 null 이에요 */
export function useDevice(): Device | null {
  return useSyncExternalStore(noSubscribe, detectDevice, () => null)
}
