"use client"

import { useEffect, useState } from "react"

import { CoverArt } from "@/components/cover-art"
import { artworkUrl } from "@/lib/apple/convert"
import type { Track } from "@/lib/types"
import { cn } from "@/lib/utils"
import styles from "./hero-cover.module.css"
import { MotionArtwork } from "./motion-artwork"

/** The small cover is there at once. The large one goes on top when it is ready to draw */
function Layer({ track, px, motion }: { track: Track; px: number; motion: boolean }) {
  const [sharp, setSharp] = useState<string | null>(null)
  const large = artworkUrl(track.artwork, px)

  useEffect(() => {
    if (!large) return
    let alive = true
    const img = new Image()
    img.src = large
    img.decode().then(
      () => alive && setSharp(large),
      () => undefined
    )
    return () => {
      alive = false
    }
  }, [large])

  return (
    <CoverArt hue={track.coverHue} src={track.coverUrl} className={styles.layer}>
      {sharp && (
        // eslint-disable-next-line @next/next/no-img-element -- straight from Apple's image server in the size we ask for
        <img src={sharp} alt="" draggable={false} className={styles.sharp} />
      )}
      {motion && <MotionArtwork track={track} />}
    </CoverArt>
  )
}

const coverOf = (track: Track) => `${track.id} ${track.coverUrl ?? ""}`

/** A large cover. The next one fades in over the last one instead of popping up */
export function HeroCover({
  track,
  px = 1000,
  motion = true,
  className,
}: {
  track: Track
  /** Of the large picture */
  px?: number
  motion?: boolean
  className?: string
}) {
  const [layers, setLayers] = useState([track])
  const top = layers[layers.length - 1]
  if (coverOf(top) !== coverOf(track)) setLayers([top, track])

  return (
    <div className={cn(styles.cover, className)}>
      {layers.map((layer) => (
        <Layer key={coverOf(layer)} track={layer} px={px} motion={motion && layer.id === track.id} />
      ))}
    </div>
  )
}
