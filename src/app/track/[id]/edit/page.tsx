import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"

import { LyricsEditor } from "@/components/track/lyrics-editor"
import { TrackEditForm } from "@/components/track/track-edit-form"
import { buttonVariants } from "@/components/ui/button"
import { loadLyrics } from "@/lib/lyrics/actions"
import { getCurrentUser } from "@/lib/supabase/server"
import { fetchTrack } from "@/lib/tracks"

export const metadata: Metadata = { title: "곡 관리" }

export default function TrackEditPage({ params }: PageProps<"/track/[id]/edit">) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-10">
      <h1 className="text-3xl font-extrabold tracking-tight">곡 관리</h1>
      <Suspense fallback={<div className="h-[500px] animate-pulse rounded-xl bg-muted/40" />}>
        {params.then(({ id }) => (
          <EditGate id={id} />
        ))}
      </Suspense>
    </div>
  )
}

async function EditGate({ id }: { id: string }) {
  const [track, user, lyrics] = await Promise.all([fetchTrack(id), getCurrentUser(), loadLyrics(id)])

  if (!user) {
    return (
      <Notice>
        곡을 고치려면 로그인이 필요해요.
        <Link
          href={`/login?next=/track/${id}/edit`}
          className={buttonVariants({ className: "mt-4" })}
        >
          로그인하기
        </Link>
      </Notice>
    )
  }
  if (!track || track.artist.id !== user.id) {
    return <Notice>내가 올린 곡만 고칠 수 있어요.</Notice>
  }

  return (
    <TrackEditForm
      track={{
        id: track.id,
        title: track.title,
        description: track.description ?? "",
        genre: track.genre,
        coverUrl: track.coverUrl,
        coverHue: track.coverHue,
      }}
      extra={<LyricsEditor trackId={track.id} audioUrl={track.audioUrl} initial={lyrics} />}
    />
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
      {children}
    </div>
  )
}
