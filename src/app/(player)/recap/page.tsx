import type { Metadata } from "next"

import { RecapView } from "@/components/recap/recap-view"

export const metadata: Metadata = { title: "Recap", robots: { index: false } }

/** Year-end recap. It comes from the listener's own Apple Music account, so all of it loads in the browser */
export default function RecapPage() {
  return <RecapView />
}
