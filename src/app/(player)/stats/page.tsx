import type { Metadata } from "next"

import { ListeningStats } from "@/components/stats/listening-stats"

export const metadata: Metadata = { title: "My Stats", robots: { index: false } }

export default function StatsPage() {
  return <ListeningStats />
}
