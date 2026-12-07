import { cache, Suspense } from "react"
import type { Metadata } from "next"
import { io } from "next/cache"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Repeat2, Settings2 } from "lucide-react"

import { CoverArt } from "@/components/cover-art"
import { AddToPlaylist } from "@/components/playlist/add-to-playlist"
import { FollowButton } from "@/components/profile/follow-button"
import { ShareButton } from "@/components/share-button"
import { CommentSection } from "@/components/track/comment-section"
import { LikeButton } from "@/components/track/like-button"
import { ReportButton } from "@/components/track/report-button"
import { TrackPlayer } from "@/components/track/track-player"
import { TrackRow } from "@/components/track/track-row"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { fetchComments } from "@/lib/comments"
import { fetchFollowInfo, type FollowInfo } from "@/lib/follows"
import { formatCount, timeAgo } from "@/lib/format"
import { genreLabel } from "@/lib/genres"
import { fetchArtistTracks, fetchLikeState, fetchTrack } from "@/lib/tracks"
import type { Artist } from "@/lib/types"

// 메타데이터와 본문이 같은 요청에서 곡을 한 번만 불러오게 해요
const getTrack = cache(fetchTrack)

export async function generateMetadata({ params }: PageProps<"/track/[id]">): Promise<Metadata> {
  const { id } = await params
  const track = await getTrack(id)
  if (!track) return { title: "곡을 찾을 수 없어요" }
  const title = `${track.title} - ${track.artist.name}`
  const description = track.description ?? `${track.artist.name}의 ${genreLabel(track.genre)} 곡`
  return {
    title,
    description,
    // 카카오톡 등에 링크를 붙이면 커버와 제목이 미리보기로 나와요
    openGraph: {
      type: "music.song",
      siteName: "Loop",
      locale: "ko_KR",
      title,
      description,
      url: `/track/${track.id}`,
      // 미리보기 이미지는 같은 폴더의 opengraph-image.tsx가 만들어요.
      // 여기에 images를 넣으면(undefined라도) 그 이미지가 무시되니 넣지 마세요.
    },
  }
}

export default function TrackPage({ params }: PageProps<"/track/[id]">) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-10">
      <Suspense fallback={<TrackSkeleton />}>
        {params.then(({ id }) => (
          <TrackDetail id={id} />
        ))}
      </Suspense>
    </div>
  )
}

async function loadTrackPage(id: string) {
  const track = await getTrack(id)
  if (!track) return null
  const [others, like, comments, follow] = await Promise.all([
    track.artist.id
      ? fetchArtistTracks(track.artist.id, { excludeId: track.id })
      : Promise.resolve([]),
    fetchLikeState(track.id),
    fetchComments(track.id),
    track.artist.id ? fetchFollowInfo(track.artist.id) : Promise.resolve(null),
  ])
  await io()
  return { track, others, like, comments, follow, now: Date.now() }
}

async function TrackDetail({ id }: { id: string }) {
  const data = await loadTrackPage(id)
  if (!data) notFound()
  const { track, others, like, comments, follow, now } = data
  const isMine = like.userId !== null && like.userId === track.artist.id

  return (
    <>
      <CoverBackdrop hue={track.coverHue} src={track.coverUrl} />
      {/* 숨겨진 곡은 올린 본인과 운영자만 볼 수 있어요 */}
      {track.hidden && (
        <p role="status" className="rounded-xl bg-destructive/15 px-4 py-3 text-sm text-destructive">
          {isMine
            ? "신고가 확인돼 숨겨진 곡이에요. 나만 볼 수 있고 차트에도 나오지 않아요. 이의가 있으면 이용약관의 문의 이메일로 알려 주세요."
            : "숨겨진 곡이에요. 운영자라서 보이는 거예요."}
        </p>
      )}
      <section className="flex flex-col gap-6 sm:flex-row sm:items-end sm:gap-8">
        <CoverArt
          hue={track.coverHue}
          src={track.coverUrl}
          className="mx-auto w-full max-w-sm rounded-2xl shadow-2xl shadow-black/25 sm:mx-0 sm:w-64"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="secondary">{genreLabel(track.genre)}</Badge>
            <span>{timeAgo(track.createdAt, now)} 업로드</span>
            <span className="flex items-center gap-1 tabular-nums" title="로그인한 사람이 30초 이상 들은 횟수">
              · <Repeat2 className="size-4" aria-hidden />
              루프 {formatCount(track.stats.loops)}
            </span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight break-words sm:text-4xl">
            {track.title}
          </h1>
          <Link
            href={`/artist/${track.artist.handle}`}
            className="w-fit text-lg font-semibold text-muted-foreground hover:text-foreground hover:underline"
          >
            {track.artist.name}
          </Link>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground tabular-nums">
            <LikeButton
              trackId={track.id}
              liked={like.liked}
              count={track.stats.likes}
              loggedIn={like.loggedIn}
            />
            <AddToPlaylist trackId={track.id} loggedIn={like.loggedIn} />
            <ShareButton
              path={`/track/${track.id}`}
              title={`${track.title} - ${track.artist.name}`}
              text={`${track.artist.name}의 「${track.title}」 Loop에서 들어 보세요`}
            />
            {isMine && (
              <Link
                href={`/track/${track.id}/edit`}
                aria-label="곡 관리"
                title="곡 관리"
                className="inline-flex size-10 items-center justify-center gap-2 rounded-full border text-sm font-semibold text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground sm:w-auto sm:px-4 [&_svg]:size-4"
              >
                <Settings2 />
                <span className="hidden sm:inline">곡 관리</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      <TrackPlayer track={track} queue={[track, ...others]} />

      {follow && (
        <ArtistCard artist={track.artist} follow={follow} isMine={isMine} />
      )}

      {track.description && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">소개</h2>
          <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
            {track.description}
          </p>
        </section>
      )}

      <CommentSection
        trackId={track.id}
        initialComments={comments}
        viewerId={like.userId}
        now={now}
      />

      {others.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">{track.artist.name}의 다른 곡</h2>
          <ul className="flex flex-col">
            {others.map((t) => (
              <TrackRow key={t.id} track={t} queue={others} meta={timeAgo(t.createdAt, now)} />
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4 border-t pt-6">
        <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← 차트로 돌아가기
        </Link>
        {!isMine && <ReportButton trackId={track.id} loggedIn={like.loggedIn} />}
      </div>
    </>
  )
}

/** 곡을 올린 아티스트 카드. 여기서 바로 팔로우할 수 있어요 */
function ArtistCard({
  artist,
  follow,
  isMine,
}: {
  artist: Artist
  follow: FollowInfo
  isMine: boolean
}) {
  return (
    <section className="flex items-center gap-4 rounded-2xl border bg-card p-4">
      <Link href={`/artist/${artist.handle}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar className="size-12">
          {artist.avatarUrl && (
            <AvatarImage src={artist.avatarUrl} alt="" referrerPolicy="no-referrer" />
          )}
          <AvatarFallback className="text-base font-bold">{artist.name.slice(0, 1)}</AvatarFallback>
        </Avatar>
        <span className="min-w-0">
          <span className="block truncate font-bold hover:underline">{artist.name}</span>
          <span className="block text-sm text-muted-foreground tabular-nums">
            팔로워 {formatCount(follow.followers)}
          </span>
        </span>
      </Link>
      {!isMine && (
        <FollowButton
          artistId={artist.id}
          handle={artist.handle}
          following={follow.viewerFollows}
          loggedIn={follow.viewerId !== null}
        />
      )}
    </section>
  )
}

/** 페이지 위쪽에 커버 색이 은은하게 번지는 배경 */
function CoverBackdrop({ hue, src }: { hue: number; src?: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] overflow-hidden [mask-image:linear-gradient(to_bottom,black_30%,transparent)]"
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- 흐리게 깔리는 장식이라 최적화가 필요 없어요
        <img src={src} alt="" className="size-full scale-125 object-cover opacity-30 blur-3xl" />
      ) : (
        <div
          className="size-full"
          style={{
            background: `radial-gradient(ellipse 70% 80% at 50% 0%, oklch(0.55 0.16 ${hue} / 0.5), transparent)`,
          }}
        />
      )}
    </div>
  )
}

function TrackSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true" aria-label="곡 불러오는 중">
      <div className="flex flex-col gap-8 sm:flex-row sm:items-end">
        <div className="mx-auto aspect-square w-full max-w-sm animate-pulse rounded-2xl bg-muted sm:mx-0 sm:w-64" />
        <div className="flex flex-1 flex-col gap-3">
          <div className="h-5 w-32 animate-pulse rounded bg-muted" />
          <div className="h-10 w-2/3 animate-pulse rounded bg-muted" />
          <div className="h-6 w-40 animate-pulse rounded bg-muted" />
        </div>
      </div>
      <div className="h-16 animate-pulse rounded-lg bg-muted" />
    </div>
  )
}
