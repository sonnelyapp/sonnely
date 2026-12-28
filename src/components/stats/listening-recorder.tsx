"use client"

import { useEffect, useEffectEvent } from "react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { usePlayer } from "@/components/player/player-provider"
import { recordListening } from "@/lib/listening/recorder"

export function ListeningRecorder() {
  const { music } = useAppleMusic()
  const { current, station } = usePlayer()
  const player = useEffectEvent(() => ({ current, station }))

  useEffect(() => {
    if (music) return recordListening(music, () => player())
  }, [music])

  return null
}
