"use client"

import { useSyncExternalStore } from "react"

import { storedFlag } from "@/lib/stored-setting"
import { isWinter } from "./snow"
import { useReducedMotion } from "./use-reduced-motion"

const setting = storedFlag("sonnely:snowfall", true)
export const useSnowfallEnabled = setting.useValue
export const setSnowfallEnabled = setting.set

const subscribeNothing = () => () => {}

function useWinter() {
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

export function useSnowfall() {
  const enabled = useSnowfallEnabled()
  return useSnowAvailable() && enabled
}
