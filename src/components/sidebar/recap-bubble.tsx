"use client"

import { useState } from "react"
import Link from "next/link"
import { X } from "lucide-react"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { CoverArt } from "@/components/cover-art"
import { artworkUrl } from "@/lib/apple/convert"
import { useT } from "@/lib/i18n/locale"
import { useRecapOffer } from "@/lib/recap/use-recap"

/** Speech bubble above the account area until the listener opens this year's recap. Closing it lasts until the next launch */
export function RecapBubble() {
  return useAppleMusic().authorized ? <Bubble /> : null
}

function Bubble() {
  const recap = useRecapOffer()?.unopened
  const [closed, setClosed] = useState(false)
  const t = useT().recap
  if (!recap || closed) return null

  return (
    // The update bubble uses the same spot and comes first in the sidebar, so this one waits for it
    <div
      data-recap-bubble
      className="absolute inset-x-3 bottom-[calc(100%-0.25rem)] z-10 animate-in rounded-2xl bg-foreground text-background shadow-xl duration-300 fade-in slide-in-from-bottom-2 not-first:hidden motion-reduce:animate-none"
    >
      <Link href="/recap" className="block rounded-2xl p-4">
        <span className="flex" aria-hidden>
          {recap.songs.slice(0, 3).map((song) => (
            <CoverArt
              key={song.id}
              hue={song.coverHue}
              src={artworkUrl(song.artwork, 120) ?? song.coverUrl}
              className="size-11 rounded-lg ring-2 ring-foreground not-first:-ml-3"
            />
          ))}
        </span>
        <span className="mt-3 block text-sm font-bold break-keep">{t.ready(recap.year)}</span>
        <span className="mt-1 block text-xs leading-relaxed break-keep text-background/75">{t.readyNote}</span>
      </Link>
      <button
        type="button"
        onClick={() => setClosed(true)}
        aria-label={t.close}
        title={t.close}
        className="absolute top-2 right-2 grid size-8 place-items-center rounded-full text-background/60 hover:bg-background/10 hover:text-background"
      >
        <X className="size-4" aria-hidden />
      </button>
      <span aria-hidden className="absolute right-6 -bottom-1.5 size-3.5 rotate-45 rounded-[3px] bg-foreground" />
    </div>
  )
}
