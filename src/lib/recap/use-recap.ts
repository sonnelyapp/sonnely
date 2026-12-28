"use client"

import { useAppleLoader } from "@/components/apple/use-apple-api"

import { loadRecap, type Recap } from "./recap"

/** The newest year-end recap. data is null when Apple has no recap for this account yet */
export function useRecap() {
  return useAppleLoader<Recap | null>("year-recap-v1", loadRecap)
}
