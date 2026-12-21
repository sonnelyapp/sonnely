"use client"

import { useEffect, useRef, useSyncExternalStore } from "react"

import { storedSetting } from "@/lib/stored-setting"
import { createSnow, isWinter, type Snow } from "./snow"
import { useReducedMotion } from "./use-reduced-motion"

const setting = storedSetting<boolean>("sonnely:snowfall", true, (raw) =>
  raw === "true" ? true : raw === "false" ? false : undefined
)
export const useSnowfallEnabled = setting.useValue
export const setSnowfallEnabled = setting.set

const subscribeNothing = () => () => {}

export function useWinter() {
  return useSyncExternalStore(
    subscribeNothing,
    () => isWinter(new Date()),
    () => false
  )
}

/** Snow and its menu switch show only in winter, and only when reduced motion is off. */
export function useSnowAvailable() {
  const winter = useWinter()
  const reduce = useReducedMotion()
  return winter && !reduce
}

export function Snowfall({ playing }: { playing: boolean }) {
  const enabled = useSnowfallEnabled()
  const available = useSnowAvailable()
  if (!enabled || !available) return null
  return <SnowCanvas playing={playing} />
}

function SnowCanvas({ playing }: { playing: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const snowRef = useRef<Snow | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const snow = createSnow(canvas)
    snowRef.current = snow
    return () => {
      snow.destroy()
      snowRef.current = null
    }
  }, [])

  useEffect(() => {
    snowRef.current?.setRunning(playing)
  }, [playing])

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
}
