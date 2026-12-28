"use client"

import { useEffect, useMemo, useState } from "react"

import { artworkUrl } from "@/lib/apple/convert"
import { loadCoverColors } from "@/lib/cover-colors"
import { type CardColors, cardColors, hueColor, mostVivid } from "@/lib/recap/card-colors"
import type { Recap } from "@/lib/recap/recap"

const SAMPLE_PX = 120

type Cover = { url?: string; hue: number }

/** Colors of the covers that could be read, or the stand-in color of the first one */
async function readColors(covers: Cover[]): Promise<string[]> {
  const read = await Promise.all(covers.map(({ url }) => (url ? loadCoverColors(url) : null)))
  const found = read.flatMap((colors) => colors?.base ?? [])
  return found.length > 0 ? found : [hueColor(covers[0].hue)]
}

/** Backgrounds of the cards that take their color from the covers */
export function useCardColors(recap: Recap): Record<"song" | "songs" | "time", CardColors> {
  const { songs, albums } = useMemo(() => {
    const songs: Cover[] = recap.songs
      .slice(0, 5)
      .map((t) => ({ url: artworkUrl(t.artwork, SAMPLE_PX) ?? t.coverUrl, hue: t.coverHue }))
    const albums: Cover[] = recap.albums.slice(0, 5).map((a) => ({ url: a.coverUrl, hue: a.coverHue }))
    return { songs, albums: albums.length > 0 ? albums : songs }
  }, [recap])

  const [loaded, setLoaded] = useState<{ recap: Recap; song: string; songs: string; time: string } | null>(null)
  useEffect(() => {
    let alive = true
    void Promise.all([readColors(songs.slice(0, 1)), readColors(songs), readColors(albums)]).then(([top, all, album]) => {
      if (alive) setLoaded({ recap, song: top[0], songs: mostVivid(all), time: mostVivid(album) })
    })
    return () => {
      alive = false
    }
  }, [recap, songs, albums])

  return useMemo(() => {
    const source =
      loaded?.recap === recap
        ? loaded
        : { song: hueColor(songs[0].hue), songs: hueColor(songs[0].hue), time: hueColor(albums[0].hue) }
    return {
      song: cardColors(source.song, "deep"),
      songs: cardColors(source.songs, "vivid"),
      time: cardColors(source.time, "bright"),
    }
  }, [loaded, recap, songs, albums])
}
