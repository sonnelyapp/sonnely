"use client"

import { type CSSProperties, useMemo } from "react"

import { coverTones } from "@/components/player/glass/tones"
import { usePlayer } from "@/components/player/player-context"
import { type CoverSource, useCoverColors } from "@/components/player/use-cover-colors"
import styles from "./ambient-light.module.css"
import { usePageTint } from "./page-tint"

/** Soft light behind every page, in the colors of the open album or the song that is playing */
export function AmbientLight() {
  const { current } = usePlayer()
  const page = usePageTint()
  const cover = page && !page.faint ? page : (current ?? page)
  return cover && <Light cover={cover} faint={cover === page && page.faint} />
}

function Light({ cover, faint }: { cover: CoverSource; faint: boolean }) {
  const colors = useCoverColors(cover)
  const [first, second] = useMemo(() => coverTones(colors).glow, [colors])
  return (
    <div
      aria-hidden
      data-faint={faint ? "" : undefined}
      className={styles.light}
      style={{ "--light-1": `rgb(${first.join(" ")})`, "--light-2": `rgb(${second.join(" ")})` } as CSSProperties}
    />
  )
}
