import { cache, Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Lock } from "lucide-react"

import { PlaylistCover } from "@/components/playlist/playlist-cover"
import { PlaylistOwnerTools, RemoveFromPlaylist } from "@/components/playlist/playlist-owner-tools"
import { ShareButton } from "@/components/share-button"
import { PlayAllButton } from "@/components/track/play-all-button"
import { TrackRow } from "@/components/track/track-row"
import { buttonVariants } from "@/components/ui/button"
import { fetchPlaylist } from "@/lib/playlists"

// 메타데이터와 본문이 같은 요청에서 한 번만 불러오게 해요
const getPlaylist = cache(fetchPlaylist)

export async function generateMetadata({ params }: PageProps<"/playlist/[id]">): Promise<Metadata> {
  const { id } = await params
  const playlist = await getPlaylist(id)
  if (!playlist) return { title: "플레이리스트를 찾을 수 없어요" }
  const description =
    playlist.description ?? `${playlist.owner.name}의 플레이리스트 · 곡 ${playlist.trackCount}개`
  return {
    title: `${playlist.title} - ${playlist.owner.name}`,
    description,
    robots: playlist.isPublic ? undefined : { index: false },
    openGraph: {
      siteName: "Loop",
      locale: "ko_KR",
      title: `${playlist.title} | Loop 플레이리스트`,
      description,
      url: `/playlist/${playlist.id}`,
    },
  }
}

export default function PlaylistPage({ params }: PageProps<"/playlist/[id]">) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-10">
      <Suspense fallback={<PlaylistSkeleton />}>
        {params.then(({ id }) => (
          <PlaylistDetail id={id} />
        ))}
      </Suspense>
    </div>
  )
}

function totalDuration(seconds: number) {
  const min = Math.floor(seconds / 60)
  if (min >= 60) return `${Math.floor(min / 60)}시간 ${min % 60}분`
  const sec = Math.round(seconds % 60)
  return sec > 0 ? `${min}분 ${sec}초` : `${min}분`
}

async function PlaylistDetail({ id }: { id: string }) {
  const playlist = await getPlaylist(id)
  if (!playlist) notFound()
  const { tracks } = playlist
  const seconds = tracks.reduce((sum, t) => sum + t.durationSec, 0)

  return (
    <>
      <section className="flex flex-col gap-6 sm:flex-row sm:items-end sm:gap-8">
        <PlaylistCover
          covers={playlist.covers}
          className="mx-auto w-full max-w-64 rounded-2xl shadow-2xl shadow-black/25 sm:mx-0 sm:w-56"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
            플레이리스트
            {!playlist.isPublic && (
              <span className="flex items-center gap-1 text-muted-foreground">
                · <Lock className="size-3.5" aria-hidden />
                비공개
              </span>
            )}
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight break-words sm:text-4xl">
            {playlist.title}
          </h1>
          {playlist.description && (
            <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
              {playlist.description}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            <Link
              href={`/artist/${playlist.owner.handle}`}
              className="font-semibold text-foreground hover:underline"
            >
              {playlist.owner.name}
            </Link>
            {" · "}곡 {tracks.length}개{tracks.length > 0 && ` · ${totalDuration(seconds)}`}
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        {tracks.length > 0 && <PlayAllButton tracks={tracks} />}
        {playlist.isPublic && (
          <ShareButton
            path={`/playlist/${playlist.id}`}
            title={`${playlist.title} | Loop 플레이리스트`}
            text={`${playlist.owner.name}의 플레이리스트 「${playlist.title}」 Loop에서 들어 보세요`}
          />
        )}
        {playlist.isMine && (
          <PlaylistOwnerTools
            id={playlist.id}
            title={playlist.title}
            description={playlist.description}
            isPublic={playlist.isPublic}
          />
        )}
      </div>

      {tracks.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
          아직 담긴 곡이 없어요.
          {playlist.isMine && " 곡 페이지의 \"담기\" 버튼으로 곡을 넣어 보세요."}
          <Link href="/" className={buttonVariants({ variant: "outline", className: "mt-4 rounded-full" })}>
            차트 보러 가기
          </Link>
        </div>
      ) : (
        <ol className="flex flex-col">
          {tracks.map((track) => (
            <TrackRow
              key={track.id}
              track={track}
              queue={tracks}
              action={
                playlist.isMine ? (
                  <RemoveFromPlaylist playlistId={playlist.id} trackId={track.id} title={track.title} />
                ) : undefined
              }
            />
          ))}
        </ol>
      )}
    </>
  )
}

function PlaylistSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-label="플레이리스트 불러오는 중">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
        <div className="mx-auto aspect-square w-full max-w-64 animate-pulse rounded-2xl bg-muted sm:mx-0 sm:w-56" />
        <div className="flex flex-1 flex-col gap-3">
          <div className="h-5 w-24 animate-pulse rounded bg-muted" />
          <div className="h-10 w-2/3 animate-pulse rounded bg-muted" />
        </div>
      </div>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  )
}
