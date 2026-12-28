"use client"

import Link from "next/link"

import { useT } from "@/lib/i18n/locale"
import type { Recap } from "@/lib/recap/recap"
import { useRecap } from "@/lib/recap/use-recap"
import { cn } from "@/lib/utils"
import { MosaicYear, useCoverMosaic } from "./mosaic-year"
import styles from "./recap.module.css"

/** Strip on the My Stats page that opens the recap. Draws nothing when there is no recap */
export function RecapBanner() {
  const state = useRecap()
  // Keeps the space while loading, so the numbers below do not jump
  if (state.status === "loading") {
    return (
      <div aria-hidden className={cn(styles.banner, "invisible")}>
        <div>
          <MosaicYear year={2000} mosaic={null} className={styles.bannerYear} />
        </div>
      </div>
    )
  }
  if (state.status !== "done" || !state.data) return null
  return <RecapBannerStrip recap={state.data} />
}

export function RecapBannerStrip({ recap }: { recap: Recap }) {
  const t = useT().stats
  const mosaic = useCoverMosaic(recap.songs)
  return (
    <section aria-label={t.recapReady(recap.year)} className={styles.banner}>
      <div>
        <MosaicYear year={recap.year} mosaic={mosaic} className={styles.bannerYear} />
        <p>{t.recapReady(recap.year)}</p>
        <Link href="/recap">{t.openRecap}</Link>
      </div>
    </section>
  )
}
