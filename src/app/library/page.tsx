import { Suspense } from "react"
import type { Metadata } from "next"

import { LibraryView, LibrarySkeleton } from "@/components/library/library-view"

export const metadata: Metadata = { title: "보관함", robots: { index: false } }

/** 내 Apple Music 보관함. Apple ID로 연결해야 보여서 전부 브라우저에서 불러와요 */
export default function LibraryPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">보관함</h1>
      <Suspense fallback={<LibrarySkeleton />}>
        <LibraryView />
      </Suspense>
    </div>
  )
}
